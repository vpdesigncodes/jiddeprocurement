import { useState, useEffect } from "react";
import { supabase } from "../../lib/supabaseClient";
import { useModal } from "../../hooks/useModal";
import { Modal } from "../ui/modal";
import Button from "../ui/button/Button";
import Input from "../form/input/InputField";
import Label from "../form/Label";
import { EyeIcon, EyeCloseIcon } from "../../icons";

export default function UserMetaCard() {
  const { isOpen, openModal, closeModal } = useModal();

  const [user, setUser] = useState<any>(null);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // ✅ Subscription display state
  const [premiumExpiresAt, setPremiumExpiresAt] = useState<string | null>(null);
  const [totalRequests, setTotalRequests] = useState<number>(0);
  const [cycleRequests, setCycleRequests] = useState<number>(0);

  // ✅ Paystack UI state
  const [billingLoading, setBillingLoading] = useState(false);

  // Business rules
  const FREE_QUOTA = 5;
  const PREMIUM_MONTHLY_LIMIT = 100;
  const SUB_DURATION_DAYS = 30;

  // Pricing
  const SUBSCRIPTION_FEE = 20000;

  const isPremiumActive = (expiresAt?: string | null) => {
    const exp = expiresAt ?? premiumExpiresAt;
    if (!exp) return false;
    return new Date(exp).getTime() > Date.now();
  };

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
    const { data } = await supabase.auth.getUser();
    return data.user ?? null;
  };

  const notify = async (payload: {
    title: string;
    message: string;
    type?: string;
    link?: string | null;
  }) => {
    try {
      const currentUser = await getUser();
      if (!currentUser) return;

      const { error } = await supabase.from("notifications").insert([
        {
          user_id: currentUser.id,
          title: payload.title,
          message: payload.message,
          type: payload.type ?? "info",
          link: payload.link ?? "/profile",
          is_read: false,
        },
      ]);

      if (error) console.error("Notification insert error:", error);
    } catch (e) {
      console.error("Notify failed:", e);
    }
  };

  // ✅ Robust Paystack loader
  const loadPaystackScript = (): Promise<void> =>
    new Promise((resolve, reject) => {
      if (typeof window !== "undefined" && (window as any).PaystackPop) {
        return resolve();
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

  const fetchUsage = async (userId: string, expiresAt: string | null) => {
    const { count: total, error: totalErr } = await supabase
      .from("procurement_requests")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId);

    if (totalErr) console.error("Error fetching total requests:", totalErr);
    setTotalRequests(total || 0);

    if (expiresAt) {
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
    } else {
      setCycleRequests(0);
    }
  };

  const refreshBillingData = async (userId: string) => {
    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("premium_expires_at")
      .eq("id", userId)
      .single();

    if (profileError) console.error("Error fetching billing profile:", profileError);

    const exp = profileData?.premium_expires_at ?? null;
    setPremiumExpiresAt(exp);
    await fetchUsage(userId, exp);

    return exp;
  };

  const handlePaystackCallback = (response: any) => {
    void (async () => {
      try {
        alert(`Payment successful. Reference: ${response.reference}`);

        const currentUser = await getUser();
        if (!currentUser) return;

        const prevExp = premiumExpiresAt;

        const now = new Date();
        const base =
          isPremiumActive() && premiumExpiresAt ? new Date(premiumExpiresAt) : now;

        base.setDate(base.getDate() + SUB_DURATION_DAYS);

        const { error: upErr } = await supabase
          .from("profiles")
          .update({ premium_expires_at: base.toISOString() })
          .eq("id", currentUser.id);

        if (upErr) {
          console.error(upErr);
          alert("Payment successful, but activation failed. Contact support.");
          return;
        }

        await refreshBillingData(currentUser.id);

        await notify({
          title: prevExp ? "Premium renewed" : "Premium activated",
          message: `Your Premium is active until ${formatDate(base.toISOString())}.`,
          type: "billing",
          link: "/profile",
        });
      } finally {
        setBillingLoading(false);
      }
    })();
  };

  const payWithPaystack = async () => {
    try {
      // ✅ HARD BLOCK: prevent renewal if premium is still active
      if (isPremiumActive(premiumExpiresAt)) {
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

      const currentUser = await getUser();
      if (!currentUser) {
        alert("You must be logged in.");
        setBillingLoading(false);
        return;
      }

      const emailToUse = currentUser.email || email;
      if (!emailToUse) {
        alert("Missing email. Please update your email and try again.");
        setBillingLoading(false);
        return;
      }

      const handler = PaystackPop.setup({
        key: "pk_test_da6551f2f1995cfe1bfac5853d5e10ad0fcd776e",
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
      alert(err?.message || "Unable to load Paystack. Try again.");
      setBillingLoading(false);
    }
  };

  // ✅ Load profile
  useEffect(() => {
    const fetchUserProfile = async () => {
      setLoading(true);

      const currentUser = await getUser();
      if (!currentUser) {
        setLoading(false);
        return;
      }

      setUser(currentUser);
      setEmail(currentUser.email || "");

      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("first_name, last_name, phone, premium_expires_at")
        .eq("id", currentUser.id)
        .single();

      if (profileError) {
        console.error("Error fetching profile:", profileError);
      } else {
        setFirstName(profileData?.first_name || "");
        setLastName(profileData?.last_name || "");
        setPhone(profileData?.phone || "");
        setPremiumExpiresAt(profileData?.premium_expires_at ?? null);
      }

      await fetchUsage(currentUser.id, profileData?.premium_expires_at ?? null);
      setLoading(false);
    };

    fetchUserProfile();
  }, []);

  // ✅ Save changes
  const handleSave = async () => {
    if (!user) return;
    setSaving(true);

    try {
      // 1) Update Auth metadata + password (optional)
      const { error: authError } = await supabase.auth.updateUser({
        data: { first_name: firstName, last_name: lastName, phone },
        password: password ? password : undefined,
      });
      if (authError) throw authError;

      // 2) Update profiles table
      const { error: dbError } = await supabase
        .from("profiles")
        .update({
          first_name: firstName,
          last_name: lastName,
          phone,
        })
        .eq("id", user.id);

      if (dbError) throw dbError;

      // ✅ broadcast refresh event (same pattern as AddressCard)
      window.dispatchEvent(new CustomEvent("profileUpdated"));

      // ✅ refresh local fields from DB (so UI matches DB)
      const { data: refreshed } = await supabase
        .from("profiles")
        .select("first_name, last_name, phone, premium_expires_at")
        .eq("id", user.id)
        .single();

      if (refreshed) {
        setFirstName(refreshed.first_name || "");
        setLastName(refreshed.last_name || "");
        setPhone(refreshed.phone || "");
        setPremiumExpiresAt(refreshed.premium_expires_at ?? null);
      }

      closeModal();

      await notify({
        title: "Profile updated",
        message: "Your profile details were updated successfully.",
        type: "profile",
        link: "/profile",
      });

      alert("✅ Saved successfully");
      setPassword("");
      setShowPassword(false);
    } catch (err: any) {
      console.error("❌ Error updating profile:", err);
      alert(err?.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-5 border border-gray-200 rounded-2xl dark:border-gray-800 lg:p-6">
        <p className="text-gray-500 dark:text-gray-400">Loading profile...</p>
      </div>
    );
  }

  const premiumActive = isPremiumActive();
  const canRenew = !premiumActive;
  const freeUsed = Math.min(totalRequests, FREE_QUOTA);

  return (
    <>
      <div className="p-5 border border-gray-200 rounded-2xl dark:border-gray-800 lg:p-6">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-col items-center w-full gap-6 xl:flex-row">
            <div className="w-20 h-20 overflow-hidden border border-gray-200 rounded-full dark:border-gray-800">
              <img src="/images/user/owner.jpg" alt="user" />
            </div>

            <div className="order-3 xl:order-2">
              <h4 className="mb-2 text-lg font-semibold text-center text-gray-800 dark:text-white/90 xl:text-left">
                {firstName || lastName ? `${firstName} ${lastName}` : "User"}
              </h4>

              <div className="flex flex-col items-center gap-2 xl:items-start">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${
                      premiumActive
                        ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                        : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                    }`}
                  >
                    {premiumActive ? "Premium Active" : "Free"}
                  </span>

                  <button
                    type="button"
                    onClick={() => void payWithPaystack()}
                    disabled={billingLoading || !canRenew}
                    title={
                      !canRenew && premiumExpiresAt
                        ? `You can renew after ${formatDate(premiumExpiresAt)}`
                        : undefined
                    }
                    className={`rounded-full px-3 py-1 text-xs font-medium border ${
                      billingLoading || !canRenew
                        ? "cursor-not-allowed opacity-60"
                        : "hover:bg-gray-50 dark:hover:bg-white/[0.03]"
                    } ${
                      premiumActive
                        ? "border-green-300 text-green-800 dark:border-green-700 dark:text-green-300"
                        : "border-gray-300 text-gray-700 dark:border-gray-700 dark:text-gray-200"
                    }`}
                  >
                    {billingLoading ? "Opening..." : premiumExpiresAt ? "Renew" : "Upgrade"}
                  </button>
                </div>

                {premiumActive ? (
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    <div>
                      Usage: <b>{cycleRequests}</b> / {PREMIUM_MONTHLY_LIMIT} this cycle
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
          </div>

          <button
            type="button"
            onClick={openModal}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-700 shadow-theme-xs hover:bg-gray-50 hover:text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-white/[0.03] dark:hover:text-gray-200 lg:inline-flex lg:w-auto"
          >
            <svg
              className="fill-current"
              width="18"
              height="18"
              viewBox="0 0 18 18"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M15.0911 2.78206C14.2125 1.90338 12.7878 1.90338 11.9092 2.78206L4.57524 10.116C4.26682 10.4244 4.0547 10.8158 3.96468 11.2426L3.31231 14.3352C3.25997 14.5833 3.33653 14.841 3.51583 15.0203C3.69512 15.1996 3.95286 15.2761 4.20096 15.2238L7.29355 14.5714C7.72031 14.4814 8.11172 14.2693 8.42013 13.9609L15.7541 6.62695C16.6327 5.74827 16.6327 4.32365 15.7541 3.44497L15.0911 2.78206ZM12.9698 3.84272C13.2627 3.54982 13.7376 3.54982 14.0305 3.84272L14.6934 4.50563C14.9863 4.79852 14.9863 5.2734 14.6934 5.56629L14.044 6.21573L12.3204 4.49215L12.9698 3.84272ZM11.2597 5.55281L5.6359 11.1766C5.53309 11.2794 5.46238 11.4099 5.43238 11.5522L5.01758 13.5185L6.98394 13.1037C7.1262 13.0737 7.25666 13.003 7.35947 12.9002L12.9833 7.27639L11.2597 5.55281Z"
              />
            </svg>
            Edit
          </button>
        </div>
      </div>

      <Modal isOpen={isOpen} onClose={closeModal} className="max-w-[700px] m-4">
        <div className="no-scrollbar relative w-full max-w-[700px] overflow-y-auto rounded-3xl bg-white p-4 dark:bg-gray-900 lg:p-11">
          <div className="px-2 pr-14">
            <h4 className="mb-2 text-2xl font-semibold text-gray-800 dark:text-white/90">
              Edit Personal Information
            </h4>
            <p className="mb-6 text-sm text-gray-500 dark:text-gray-400 lg:mb-7">
              Update your details to keep your profile up-to-date.
            </p>
          </div>

          <form className="flex flex-col" onSubmit={(e) => e.preventDefault()}>
            <div className="custom-scrollbar h-[450px] overflow-y-auto px-2 pb-3">
              <div className="mt-7">
                <h5 className="mb-5 text-lg font-medium text-gray-800 dark:text-white/90 lg:mb-6">
                  Personal Information
                </h5>

                <div className="grid grid-cols-1 gap-x-6 gap-y-5 lg:grid-cols-2">
                  <div className="col-span-2 lg:col-span-1">
                    <Label>First Name</Label>
                    <Input type="text" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                  </div>

                  <div className="col-span-2 lg:col-span-1">
                    <Label>Last Name</Label>
                    <Input type="text" value={lastName} onChange={(e) => setLastName(e.target.value)} />
                  </div>

                  <div className="col-span-2 lg:col-span-1">
                    <Label>Email Address</Label>
                    <Input type="text" value={email} disabled />
                  </div>

                  <div className="col-span-2 lg:col-span-1">
                    <Label>Phone</Label>
                    <Input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>

                  <div className="col-span-2 lg:col-span-1">
                    <Label>Password</Label>
                    <div className="relative">
                      <Input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter new password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute z-30 -translate-y-1/2 cursor-pointer right-4 top-1/2"
                      >
                        {showPassword ? (
                          <EyeIcon className="fill-gray-500 dark:fill-gray-400 size-5" />
                        ) : (
                          <EyeCloseIcon className="fill-gray-500 dark:fill-gray-400 size-5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 px-2 mt-6 lg:justify-end">
              <Button size="sm" variant="outline" onClick={closeModal} type="button">
                Close
              </Button>
              <Button size="sm" onClick={handleSave} disabled={saving} type="button">
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </div>
      </Modal>
    </>
  );
}
