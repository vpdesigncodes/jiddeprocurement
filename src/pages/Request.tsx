import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabaseClient";
import PageMeta from "../components/common/PageMeta";
import PageBreadcrumb from "../components/common/PageBreadCrumb";
import InputField from "../components/form/input/InputField";
import Label from "../components/form/Label";
import TextArea from "../components/form/input/TextArea";
import Select from "../components/form/Select";
import Checkbox from "../components/form/input/Checkbox";
import DropzoneComponent from "../components/form/form-elements/DropZone";
import PhoneInput from "../components/form/group-input/PhoneInput";
import Input from "../components/form/input/InputField";
import Button from "../components/ui/button/Button";
import { EnvelopeIcon } from "../icons";

type FormState = {
  productName: string;
  category: string;
  quantity: string;
  unit: string;
  productLink: string;
  priceMin: string;
  priceMax: string;
  currency: string;
  deliveryAddress: string;
  deliveryDate: string;
  expectedDeliveryDate: string;
  phone: string;
  email: string;
  notes: string;
  urgent: boolean;
  files: File[];
};

export default function RequestPage() {
  const [formData, setFormData] = useState<FormState>({
    productName: "",
    category: "",
    quantity: "",
    unit: "",
    productLink: "",
    priceMin: "",
    priceMax: "",
    currency: "NGN",
    deliveryAddress: "",
    deliveryDate: "",
    expectedDeliveryDate: "",
    phone: "",
    email: "",
    notes: "",
    urgent: false,
    files: [],
  });

  const [submitting, setSubmitting] = useState(false);
  const [requestCount, setRequestCount] = useState<number | null>(null);
  const [pendingRequestData, setPendingRequestData] =
    useState<FormState | null>(null);

  // Subscription state
  const [premiumExpiresAt, setPremiumExpiresAt] = useState<string | null>(null);

  // ✅ Upgrade modal state
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  // Business rules
  const FREE_QUOTA = 5; // lifetime
  const PREMIUM_MONTHLY_LIMIT = 100;

  // Subscription settings: ₦20k / 30 days
  const SUBSCRIPTION_FEE = 20000; // NGN
  const SUB_DURATION_DAYS = 30;

  const isPremiumActive = (expiresAt?: string | null) => {
    const exp = expiresAt ?? premiumExpiresAt;
    if (!exp) return false;
    return new Date(exp).getTime() > Date.now();
  };

  const getUser = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user ?? null;
  };

  // ✅ Always fetch latest access data from DB
  const refreshAccessInfo = async () => {
    const user = await getUser();
    if (!user) return { total: 0, expiresAt: null as string | null };

    const [{ count, error: countError }, { data: profile, error: profileError }] =
      await Promise.all([
        supabase
          .from("procurement_requests")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id),
        supabase
          .from("profiles")
          .select("premium_expires_at")
          .eq("id", user.id)
          .single(),
      ]);

    if (countError) console.error("Error fetching request count:", countError);
    if (profileError) console.error("Error fetching premium status:", profileError);

    const total = count || 0;
    const expiresAt = profile?.premium_expires_at ?? null;

    setRequestCount(total);
    setPremiumExpiresAt(expiresAt);

    return { total, expiresAt };
  };

  // ✅ Robust Paystack loader (fixes race condition)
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

  // ✅ Count premium requests used in current cycle
  const getPremiumCycleUsedCount = async (userId: string, expiresAt: string) => {
    const cycleEnd = new Date(expiresAt);
    const cycleStart = new Date(expiresAt);
    cycleStart.setDate(cycleStart.getDate() - SUB_DURATION_DAYS);

    const { count, error } = await supabase
      .from("procurement_requests")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", cycleStart.toISOString())
      .lte("created_at", cycleEnd.toISOString());

    if (error) {
      console.error("Error counting premium usage:", error);
      return 0;
    }

    return count || 0;
  };

  useEffect(() => {
    void refreshAccessInfo();
  }, []);

  const handleInputChange = (e: any) => {
    if (Array.isArray(e)) {
      setFormData((p) => ({ ...p, files: e }));
      return;
    }

    const target = e.target as HTMLInputElement;
    const { name, value, type, files, checked } = target;

    if (type === "file") {
      setFormData((p) => ({ ...p, files: files ? Array.from(files) : [] }));
    } else if (type === "checkbox") {
      setFormData((p) => ({ ...p, [name]: checked }));
    } else {
      setFormData((p) => ({ ...p, [name]: value }));
    }
  };

  const handleSelectChange = (value: string) =>
    setFormData((p) => ({ ...p, unit: value }));
  const handleTextAreaChange = (value: string, field: keyof FormState) =>
    setFormData((p) => ({ ...p, [field]: value }));
  const handleCheckboxChange = (checked: boolean) =>
    setFormData((p) => ({ ...p, urgent: checked }));

  // ✅ Submit request
  const submitRequest = async () => {
    setSubmitting(true);
    const dataToSubmit = pendingRequestData ? pendingRequestData : formData;

    try {
      const user = await getUser();
      if (!user) {
        alert("You must be logged in to submit a request.");
        return;
      }

      // Upload files
      const uploadedURLs: string[] = [];
      if (dataToSubmit.files.length > 0) {
        for (const file of dataToSubmit.files) {
          const fileName = `${user.id}/${Date.now()}_${file.name}`;
          const { error: uploadError } = await supabase.storage
            .from("request_files")
            .upload(fileName, file);
          if (uploadError) throw uploadError;

          const { data: publicUrlData } = supabase.storage
            .from("request_files")
            .getPublicUrl(fileName);
          uploadedURLs.push(publicUrlData.publicUrl);
        }
      }

      const isFreeNow = (requestCount ?? 0) < FREE_QUOTA;

      const { error: insertError } = await supabase
        .from("procurement_requests")
        .insert([
          {
            user_id: user.id,
            product_name: dataToSubmit.productName,
            category: dataToSubmit.category,
            quantity: dataToSubmit.quantity,
            unit: dataToSubmit.unit,
            product_link: dataToSubmit.productLink,
            price_min: parseFloat(dataToSubmit.priceMin) || null,
            price_max: parseFloat(dataToSubmit.priceMax) || null,
            currency: dataToSubmit.currency,
            delivery_address: dataToSubmit.deliveryAddress,
            delivery_date: dataToSubmit.deliveryDate || null,
            expected_delivery_date: dataToSubmit.expectedDeliveryDate || null,
            phone: dataToSubmit.phone,
            email: dataToSubmit.email,
            notes: dataToSubmit.notes,
            urgent: dataToSubmit.urgent,
            files: uploadedURLs,
            status: "pending",
            payment_status: isFreeNow ? "free" : "premium",
          },
        ]);

      if (insertError) throw insertError;

      // ✅ NOTIFICATION: Request submitted
      const { error: notifErr } = await supabase.from("notifications").insert([
        {
          user_id: user.id,
          title: "Request submitted",
          message:
            "We received your procurement request and will start processing it.",
          type: "success",
          link: "/requests",
        },
      ]);
      if (notifErr) console.error("Notification insert error:", notifErr);

      alert("✅ Request submitted successfully!");

      // ✅ Refresh counts from DB so UI stays accurate even if DB changed
      await refreshAccessInfo();

      setFormData({
        productName: "",
        category: "",
        quantity: "",
        unit: "",
        productLink: "",
        priceMin: "",
        priceMax: "",
        currency: "NGN",
        deliveryAddress: "",
        deliveryDate: "",
        expectedDeliveryDate: "",
        phone: "",
        email: "",
        notes: "",
        urgent: false,
        files: [],
      });

      setPendingRequestData(null);
    } catch (err: any) {
      console.error(err);
      alert(err.message || "Error submitting request");
    } finally {
      setSubmitting(false);
    }
  };

  // ✅ Paystack callback MUST be a plain function
  const handlePaystackCallback = (response: any) => {
    void (async () => {
      alert(`Payment successful. Reference: ${response.reference}`);

      const user = await getUser();
      if (!user) return;

      const now = new Date();
      const base =
        isPremiumActive() && premiumExpiresAt ? new Date(premiumExpiresAt) : now;

      // Extend by 30 days
      base.setDate(base.getDate() + SUB_DURATION_DAYS);

      const { error: upErr } = await supabase
        .from("profiles")
        .update({
          premium_expires_at: base.toISOString(),
        })
        .eq("id", user.id);

      if (upErr) {
        console.error(upErr);
        alert(
          "Payment successful, but subscription activation failed. Contact support."
        );
        return;
      }

      // ✅ NOTIFICATION: Premium activated/renewed
      const { error: premNotifErr } = await supabase.from("notifications").insert([
        {
          user_id: user.id,
          title: "Premium activated",
          message: `Your Premium plan is active. You now have up to ${PREMIUM_MONTHLY_LIMIT} requests per month.`,
          type: "success",
          link: "/profile",
        },
      ]);
      if (premNotifErr) console.error("Premium notification error:", premNotifErr);

      setPremiumExpiresAt(base.toISOString());

      // ✅ Refresh access info (keeps state correct)
      await refreshAccessInfo();

      // Submit the pending request now that premium is active
      if (pendingRequestData) submitRequest();
    })();
  };

  // Trigger Paystack subscription payment
  const payWithPaystack = async () => {
    try {
      await loadPaystackScript();
      const PaystackPop = (window as any).PaystackPop;

      if (!PaystackPop) throw new Error("Paystack not loaded");

      const emailToUse = pendingRequestData?.email || formData.email;
      if (!emailToUse) {
        alert("Please enter your email before proceeding.");
        return;
      }

      const handler = PaystackPop.setup({
        key: "pk_test_da6551f2f1995cfe1bfac5853d5e10ad0fcd776e",
        email: emailToUse,
        amount: Number(SUBSCRIPTION_FEE) * 100,
        currency: "NGN",
        onClose: () => alert("Payment cancelled"),
        callback: handlePaystackCallback,
      });

      handler.openIframe();
    } catch (err: any) {
      console.error("Paystack error:", err);
      alert(err?.message || "Unable to load Paystack. Try again.");
    }
  };

  // ✅ Open Paystack from modal without overlay blocking it
  const openPaystackFromModal = () => {
    setShowUpgradeModal(false);
    setTimeout(() => {
      void payWithPaystack();
    }, 80);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const user = await getUser();
      if (!user) {
        alert("You must be logged in to submit a request.");
        setSubmitting(false);
        return;
      }

      // ✅ ALWAYS re-check DB right before gating decisions (fixes your delete-test)
      const { total, expiresAt } = await refreshAccessInfo();

      const usedFree = total >= FREE_QUOTA;

      // If still within free quota, allow
      if (!usedFree) {
        await submitRequest();
        return;
      }

      // Free quota exhausted: user must be premium
      const premiumActive = isPremiumActive(expiresAt);
      if (!premiumActive) {
        setPendingRequestData(formData);
        setSubmitting(false);
        setShowUpgradeModal(true);
        return;
      }

      // Premium active: enforce 100 per cycle
      if (!expiresAt) {
        alert("Subscription data missing. Please refresh.");
        setSubmitting(false);
        return;
      }

      const usedThisCycle = await getPremiumCycleUsedCount(user.id, expiresAt);
      if (usedThisCycle >= PREMIUM_MONTHLY_LIMIT) {
        alert(
          `You’ve reached your Premium limit (${PREMIUM_MONTHLY_LIMIT} requests for this billing cycle).`
        );
        setSubmitting(false);
        return;
      }

      await submitRequest();
    } catch (err: any) {
      console.error(err);
      alert(err.message || "Error submitting request");
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageMeta
        title="Request a Product | JiddeProcure"
        description="Submit a procurement request so our team can source and deliver your product."
      />
      <PageBreadcrumb pageTitle="Request a Product" />

      <div className="min-h-screen rounded-2xl border border-gray-200 bg-white px-5 py-7 dark:border-gray-800 dark:bg-white/[0.03] xl:px-10 xl:py-12">
        <div className="mx-auto w-full max-w-[800px]">
          <h3 className="mb-6 font-semibold text-gray-800 text-2xl dark:text-white/90 text-center">
            Procurement Request Form
          </h3>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Product Info */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <Label>Product Name</Label>
                <InputField
                  name="productName"
                  value={formData.productName}
                  onChange={handleInputChange}
                  required
                />
              </div>
              <div>
                <Label>Category</Label>
                <InputField
                  name="category"
                  value={formData.category}
                  onChange={handleInputChange}
                  placeholder="e.g. Electronics"
                />
              </div>
              <div>
                <Label>Quantity</Label>
                <InputField
                  type="number"
                  name="quantity"
                  value={formData.quantity}
                  onChange={handleInputChange}
                  required
                />
              </div>
              <div>
                <Label>Unit</Label>
                <Select
                  options={[
                    { value: "pcs", label: "Pieces" },
                    { value: "kg", label: "Kilograms" },
                    { value: "carton", label: "Carton" },
                    { value: "litre", label: "Litres" },
                  ]}
                  placeholder="Select unit"
                  onChange={handleSelectChange}
                />
              </div>
              <div>
                <Label>Product Link</Label>
                <InputField
                  type="url"
                  name="productLink"
                  value={formData.productLink}
                  onChange={handleInputChange}
                />
              </div>
            </div>

            {/* Price Range */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div>
                <Label>Min Price</Label>
                <InputField
                  type="number"
                  name="priceMin"
                  value={formData.priceMin}
                  onChange={handleInputChange}
                />
              </div>
              <div>
                <Label>Max Price</Label>
                <InputField
                  type="number"
                  name="priceMax"
                  value={formData.priceMax}
                  onChange={handleInputChange}
                />
              </div>
              <div>
                <Label>Currency</Label>
                <Select
                  options={[
                    { value: "NGN", label: "NGN" },
                    { value: "USD", label: "USD" },
                    { value: "GBP", label: "GBP" },
                  ]}
                  placeholder="Select currency"
                  onChange={(val) => setFormData((p) => ({ ...p, currency: val }))}
                />
              </div>
            </div>

            {/* Delivery Info */}
            <div>
              <Label>Delivery Address</Label>
              <TextArea
                value={formData.deliveryAddress}
                onChange={(v) => handleTextAreaChange(v, "deliveryAddress")}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <Label>Preferred Delivery Date</Label>
                <InputField
                  type="date"
                  name="deliveryDate"
                  value={formData.deliveryDate}
                  onChange={handleInputChange}
                />
              </div>
              <div>
                <Label>Expected Delivery Date</Label>
                <InputField
                  type="date"
                  name="expectedDeliveryDate"
                  value={formData.expectedDeliveryDate}
                  onChange={handleInputChange}
                />
              </div>
            </div>

            {/* Contact Info */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <Label>Email</Label>
                <div className="relative">
                  <Input
                    type="email"
                    name="email"
                    placeholder="info@gmail.com"
                    value={formData.email}
                    onChange={handleInputChange}
                    className="pl-[62px]"
                    required
                  />
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 border-r border-gray-200 px-3.5 py-3 text-gray-500">
                    <EnvelopeIcon className="size-6" />
                  </span>
                </div>
              </div>

              <div>
                <Label>Whatsapp</Label>
                <PhoneInput
                  selectPosition="start"
                  countries={[{ code: "NG", label: "+234" }]}
                  placeholder="+234 801 234 5678"
                  value={formData.phone}
                  onChange={(phone) => setFormData((p) => ({ ...p, phone }))}
                />
              </div>
            </div>

            {/* Notes */}
            <div>
              <Label>Additional Notes</Label>
              <TextArea
                value={formData.notes}
                onChange={(v) => handleTextAreaChange(v, "notes")}
              />
            </div>

            {/* File Upload */}
            <div>
              <Label>Upload Files (optional)</Label>
              <DropzoneComponent
                onChange={(files) => setFormData((prev) => ({ ...prev, files }))}
              />
              {formData.files.length > 0 && (
                <div className="mt-3 grid grid-cols-3 gap-3">
                  {formData.files.map((file, idx) => (
                    <div
                      key={idx}
                      className="border p-2 rounded-lg text-sm text-gray-600"
                    >
                      {file.type.startsWith("image/") ? (
                        <img
                          src={URL.createObjectURL(file)}
                          alt={file.name}
                          className="h-20 w-full object-cover rounded"
                        />
                      ) : (
                        <p className="truncate">{file.name}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Urgency */}
            <div>
              <Checkbox
                checked={formData.urgent}
                onChange={handleCheckboxChange}
                label="Mark as urgent"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={submitting}>
                {submitting ? "Submitting..." : "Submit Request"}
              </Button>
            </div>
          </form>
        </div>
      </div>

      {/* ✅ Upgrade Modal */}
      {showUpgradeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-gray-900">
            <h4 className="text-lg font-semibold text-gray-900 dark:text-white">
              Upgrade to Premium
            </h4>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
              You’ve used all {FREE_QUOTA} free procurement requests. Upgrade to
              Premium to get <b>{PREMIUM_MONTHLY_LIMIT} requests/month</b>.
            </p>

            <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">
              <div className="flex items-center justify-between">
                <span>Premium</span>
                <span className="font-semibold">
                  ₦{SUBSCRIPTION_FEE.toLocaleString()}/month
                </span>
              </div>
              <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                Requests reset every 30 days. Cancel anytime.
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800"
                onClick={() => {
                  setShowUpgradeModal(false);
                  setPendingRequestData(null);
                }}
              >
                Not now
              </button>

              <button
                type="button"
                className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
                onClick={openPaystackFromModal}
              >
                Upgrade & Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
