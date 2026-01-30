import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { useModal } from "../../hooks/useModal";
import { Modal } from "../ui/modal";
import Button from "../ui/button/Button";
import Input from "../form/input/InputField";
import Label from "../form/Label";

export default function UserAddressCard() {
  const { isOpen, openModal, closeModal } = useModal();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  const [address, setAddress] = useState("");
  const [country, setCountry] = useState("");
  const [cityState, setCityState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [nin, setNin] = useState("");

  // ✅ Notification helper (no UI changes)
  const notify = async (payload: {
    title: string;
    message: string;
    type?: string;
    link?: string | null;
  }) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase.from("notifications").insert([
        {
          user_id: user.id,
          title: payload.title,
          message: payload.message,
          type: payload.type ?? "profile",
          link: payload.link ?? "/profile",
          is_read: false,
        },
      ]);

      if (error) console.error("Notification insert error:", error);
    } catch (e) {
      console.error("Notify failed:", e);
    }
  };

  // Fetch current user + their address data
  useEffect(() => {
    const fetchAddressData = async () => {
      setLoading(true);
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData?.user) return setLoading(false);

      const uid = userData.user.id;
      setUserId(uid);

      const { data: profile, error } = await supabase
        .from("profiles")
        .select("address, country, city_state, postal_code, nin")
        .eq("id", uid)
        .single();

      if (error) console.error("❌ Error fetching address:", error);
      else if (profile) {
        setAddress(profile.address || "");
        setCountry(profile.country || "");
        setCityState(profile.city_state || "");
        setPostalCode(profile.postal_code || "");
        setNin(profile.nin || "");
      }

      setLoading(false);
    };

    fetchAddressData();
  }, []);

  // Handle save + notify changes
  const handleSave = async () => {
    if (!userId) return;
    setSaving(true);

    try {
      // ✅ Get "before" values to detect changes
      const { data: beforeProfile, error: beforeErr } = await supabase
        .from("profiles")
        .select("address, country, city_state, postal_code, nin")
        .eq("id", userId)
        .single();

      if (beforeErr) console.error("❌ Error fetching previous address:", beforeErr);

      const oldAddress = beforeProfile?.address ?? "";
      const oldCountry = beforeProfile?.country ?? "";
      const oldCityState = beforeProfile?.city_state ?? "";
      const oldPostal = beforeProfile?.postal_code ?? "";
      const oldNin = beforeProfile?.nin ?? "";

      const { error } = await supabase
        .from("profiles")
        .update({
          address,
          country,
          city_state: cityState,
          postal_code: postalCode,
          nin,
        })
        .eq("id", userId);

      if (error) {
        console.error("❌ Error saving address:", error);
        return;
      }

      console.log("✅ Address updated successfully!");
      window.dispatchEvent(new CustomEvent("profileUpdated"));
      closeModal();

      // ✅ Notify only if something changed
      const changed: string[] = [];
      if ((oldAddress || "") !== (address || "")) changed.push("address");
      if ((oldCountry || "") !== (country || "")) changed.push("country");
      if ((oldCityState || "") !== (cityState || "")) changed.push("city/state");
      if ((oldPostal || "") !== (postalCode || "")) changed.push("postal code");
      if ((oldNin || "") !== (nin || "")) changed.push("NIN");

      if (changed.length > 0) {
        await notify({
          title: "Address updated",
          message: `Updated: ${changed.join(", ")}.`,
          type: "profile",
          link: "/profile",
        });
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-5 border border-gray-200 rounded-2xl dark:border-gray-800 lg:p-6">
        <p className="text-gray-500 dark:text-gray-400">Loading address...</p>
      </div>
    );
  }

  return (
    <>
      <div className="p-5 border border-gray-200 rounded-2xl dark:border-gray-800 lg:p-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h4 className="text-lg font-semibold text-gray-800 dark:text-white/90 lg:mb-6">
              Address
            </h4>
            <div>
              <p className="mb-2 text-xs leading-normal text-gray-500 dark:text-gray-400">
                Address
              </p>
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                {address || "No address provided"}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-7 2xl:gap-x-32">
              <div>
                <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">Country</p>
                <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                  {country || "—"}
                </p>
              </div>

              <div>
                <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">City/State</p>
                <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                  {cityState || "—"}
                </p>
              </div>

              <div>
                <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">Postal Code</p>
                <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                  {postalCode || "—"}
                </p>
              </div>

              <div>
                <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">NIN</p>
                <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                  {nin || "—"}
                </p>
              </div>
            </div>
          </div>

          <button
            onClick={openModal}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-700 shadow-theme-xs hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-white/[0.03] dark:hover:text-gray-200 lg:inline-flex lg:w-auto"
          >
            <svg
              className="fill-current"
              width="18"
              height="18"
              viewBox="0 0 18 18"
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

      {/* Modal Section */}
      <Modal isOpen={isOpen} onClose={closeModal} className="max-w-[700px] m-4">
        <div className="relative w-full p-4 overflow-y-auto bg-white no-scrollbar rounded-3xl dark:bg-gray-900 lg:p-11">
          <div className="px-2 pr-14">
            <h4 className="mb-2 text-2xl font-semibold text-gray-800 dark:text-white/90">
              Edit Address
            </h4>
            <p className="mb-6 text-sm text-gray-500 dark:text-gray-400 lg:mb-7">
              Update your details to keep your address information up to date.
            </p>
          </div>

          <form className="flex flex-col">
            <div className="px-2 overflow-y-auto custom-scrollbar">
              <div className="grid grid-cols-1 gap-x-6 gap-y-5 lg:grid-cols-2">
                <div>
                  <Label>Address</Label>
                  <Input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>

                <div>
                  <Label>Country</Label>
                  <Input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                  />
                </div>

                <div>
                  <Label>City/State</Label>
                  <Input
                    type="text"
                    value={cityState}
                    onChange={(e) => setCityState(e.target.value)}
                  />
                </div>

                <div>
                  <Label>Postal Code</Label>
                  <Input
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                  />
                </div>

                <div>
                  <Label>NIN</Label>
                  <Input
                    type="number"
                    value={nin}
                    onChange={(e) => {
                      const value = e.target.value.slice(0, 11);
                      setNin(value);
                    }}
                    placeholder="Enter 11-digit NIN"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 px-2 mt-6 lg:justify-end">
              <Button size="sm" variant="outline" onClick={closeModal}>
                Close
              </Button>
              <Button size="sm" onClick={handleSave} disabled={saving}>
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </div>
      </Modal>
    </>
  );
}
