import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabaseClient";

export default function BillingCard() {
  const [loading, setLoading] = useState(true);
  const [billingLoading, setBillingLoading] = useState(false);

  const [premiumExpiresAt, setPremiumExpiresAt] = useState<string | null>(null);
  const [totalRequests, setTotalRequests] = useState<number>(0);
  const [cycleRequests, setCycleRequests] = useState<number>(0);
  const [email, setEmail] = useState<string>("");

  // Business rules
  const FREE_QUOTA = 5;
  const PREMIUM_MONTHLY_LIMIT = 100;
  const SUB_DURATION_DAYS = 30;
  const SUBSCRIPTION_FEE = 20000;

  const isPremiumActive = useMemo(() => {
    if (!premiumExpiresAt) return false;
    return new Date(premiumExpiresAt).getTime() > Date.now();
  }, [premiumExpiresAt]);

  const canRenew = !isPremiumActive; // ✅ only allow renew when expired

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return iso;
    }
  };

  const getUser = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user ?? null;
  };

  const fetchUsage = async (userId: string, expiresAt: string | null) => {
    // total requests
    const { count: total, error: totalErr } = await supabase
      .from("procurement_requests")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId);

    if (totalErr) console.error("Error fetching total requests:", totalErr);
    setTotalRequests(total || 0);

    // cycle requests (only if expiry exists)
    if (!expiresAt) {
      setCycleRequests(0);
      return;
    }

    const cycleEnd = new Date(expiresAt);
    const cycleStart = new Date(expiresAt);
    cycleStart.setDate(cycleStart.getDate() - SUB_DURATION_DAYS);

    const { count: cycleCount, error: cycleErr } = await supabase
      .from("procurement_requests")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", cycleStart.toISOString())
      .lte("created_at", cycleEnd.toISOString());

    if (cycleErr) console.error("Error fetching cycle requests:", cycleErr);
    setCycleRequests(cycleCount || 0);
  };

  const refreshBillingData = async () => {
    const user = await getUser();
    if (!user) return;

    setEmail(user.email || "");

    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("premium_expires_at")
      .eq("id", user.id)
      .single();

    if (profileError) console.error("Error fetching profile:", profileError);

    const exp = profileData?.premium_expires_at ?? null;
    setPremiumExpiresAt(exp);

    await fetchUsage(user.id, exp);
  };

  useEffect(() => {
    void (async () => {
      try {
        setLoading(true);
        await refreshBillingData();
      } catch (e) {
        console.error("BillingCard init error:", e);
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Paystack loader (only used on click)
  const loadPaystackScript = (): Promise<void> =>
    new Promise((resolve, reject) => {
      if (typeof window === "undefined") {
        reject(new Error("Paystack requires a browser environment"));
        return;
      }

      if ((window as any).PaystackPop) {
        resolve();
        return;
      }

      const existing = document.getElementById(
        "paystack-script"
      ) as HTMLScriptElement | null;

      if (existing) {
        existing.addEventListener("load", () => resolve());
        existing.addEventListener("error", () =>
          reject(new Error("Paystack SDK failed to load"))
        );
        return;
      }

      const script = document.createElement("script");
      script.id = "paystack-script";
      script.src = "https://js.paystack.co/v1/inline.js";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Paystack SDK failed to load"));
      document.body.appendChild(script);
    });

  const extendPremium30Days = async () => {
    const user = await getUser();
    if (!user) throw new Error("You must be logged in.");

    const now = new Date();
    const base =
      isPremiumActive && premiumExpiresAt ? new Date(premiumExpiresAt) : now;

    base.setDate(base.getDate() + SUB_DURATION_DAYS);

    const { error: upErr } = await supabase
      .from("profiles")
      .update({ premium_expires_at: base.toISOString() })
      .eq("id", user.id);

    if (upErr) throw upErr;

    setPremiumExpiresAt(base.toISOString());
    await refreshBillingData();
  };

  // MUST be plain function
  const handlePaystackCallback = (response: any) => {
    void (async () => {
      try {
        alert(`Payment successful. Reference: ${response.reference}`);
        await extendPremium30Days();
      } catch (e: any) {
        console.error(e);
        alert(e?.message || "Payment succeeded but activation failed.");
      } finally {
        setBillingLoading(false);
      }
    })();
  };

  const payWithPaystack = async () => {
    try {
      // ✅ HARD BLOCK: prevent renewal while active
      if (!canRenew && isPremiumActive) {
        alert(
          premiumExpiresAt
            ? `Your Premium is still active until ${formatDate(
                premiumExpiresAt
              )}. You can renew after it expires.`
            : "Your Premium is still active. You can renew after it expires."
        );
        return;
      }

      setBillingLoading(true);

      await loadPaystackScript();
      const PaystackPop = (window as any).PaystackPop;
      if (!PaystackPop) throw new Error("Paystack not loaded");

      const user = await getUser();
      if (!user) throw new Error("You must be logged in.");

      const emailToUse = user.email || email;
      if (!emailToUse) throw new Error("Missing email. Please update profile.");

      const handler = PaystackPop.setup({
        key: "pk_test_da6551f2f1995cfe1bfac5853d5e10ad0fcd776e", // TODO: move to env
        email: emailToUse,
        amount: Number(SUBSCRIPTION_FEE) * 100,
        currency: "NGN",
        onClose: () => {
          alert("Payment cancelled");
          setBillingLoading(false);
        },
        callback: handlePaystackCallback,
      });

      handler.openIframe();
    } catch (err: any) {
      console.error("Paystack error:", err);
      alert(err?.message || "Unable to open Paystack. Try again.");
      setBillingLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-5 border border-gray-200 rounded-2xl dark:border-gray-800 lg:p-6">
        <p className="text-gray-500 dark:text-gray-400">Loading billing...</p>
      </div>
    );
  }

  const freeUsed = Math.min(totalRequests, FREE_QUOTA);

  return (
    <div className="p-5 border border-gray-200 rounded-2xl dark:border-gray-800 lg:p-6">
      <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-col w-full gap-2">
          <h4 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            Manage Billing
          </h4>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            View your plan, usage and renew your subscription.
          </p>

          <div className="mt-2 flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${
                  isPremiumActive
                    ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                    : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                }`}
              >
                {isPremiumActive ? "Premium Active" : "Free"}
              </span>

              <span className="text-xs text-gray-500 dark:text-gray-400">
                {isPremiumActive
                  ? `₦${SUBSCRIPTION_FEE.toLocaleString()}/month • ${PREMIUM_MONTHLY_LIMIT} requests/month`
                  : `Trial: ${FREE_QUOTA} total requests`}
              </span>
            </div>

            {isPremiumActive ? (
              <div className="text-xs text-gray-500 dark:text-gray-400">
                <div>
                  Usage: <b>{cycleRequests}</b> / {PREMIUM_MONTHLY_LIMIT} this
                  cycle
                </div>
                {premiumExpiresAt && (
                  <>
                    <div>
                      Expires: <b>{formatDate(premiumExpiresAt)}</b>
                    </div>
                    <div className="mt-1">
                      Renew available after <b>{formatDate(premiumExpiresAt)}</b>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="text-xs text-gray-500 dark:text-gray-400">
                Trial usage: <b>{freeUsed}</b> / {FREE_QUOTA}
              </div>
            )}
          </div>
        </div>

        <div className="flex w-full flex-col gap-2 xl:w-auto">
          <button
            type="button"
            onClick={() => void payWithPaystack()}
            disabled={billingLoading || (isPremiumActive && !canRenew)}
            title={
              isPremiumActive && premiumExpiresAt
                ? `You can renew after ${formatDate(premiumExpiresAt)}`
                : undefined
            }
            className={`w-full rounded-full px-4 py-3 text-sm font-medium shadow-theme-xs xl:w-auto ${
              billingLoading || (isPremiumActive && !canRenew)
                ? "cursor-not-allowed opacity-60 bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-200"
                : "bg-brand-500 text-white hover:bg-brand-600"
            }`}
          >
            {billingLoading
              ? "Opening..."
              : isPremiumActive
              ? "Renew Subscription"
              : "Upgrade to Premium"}
          </button>

          <button
            type="button"
            onClick={() => void refreshBillingData()}
            className="w-full rounded-full border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-700 shadow-theme-xs hover:bg-gray-50 hover:text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-white/[0.03] dark:hover:text-gray-200 xl:w-auto"
          >
            Refresh
          </button>
        </div>
      </div>
    </div>
  );
}
