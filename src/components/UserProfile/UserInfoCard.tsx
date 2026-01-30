import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";

type ProfileState = {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
};

export default function UserInfoCard() {
  const [profile, setProfile] = useState<ProfileState>({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
  });

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let channel: any = null;

    const fetchProfile = async () => {
      setLoading(true);

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        console.error("Error fetching user:", userError);
        setLoading(false);
        return { userId: null as string | null, userEmail: "" };
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("first_name, last_name, email, phone")
        .eq("id", user.id)
        .single();

      if (error) {
        console.error("Error fetching profile:", error);
      } else {
        setProfile({
          first_name: data?.first_name || "",
          last_name: data?.last_name || "",
          email: data?.email || user.email || "",
          phone: data?.phone || "",
        });
      }

      setLoading(false);
      return { userId: user.id, userEmail: user.email || "" };
    };

    const setup = async () => {
      const { userId, userEmail } = await fetchProfile();
      if (!userId) return;

      // ✅ subscribe only AFTER we know the userId
      channel = supabase
        .channel(`profile-updates-${userId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "profiles",
            filter: `id=eq.${userId}`,
          },
          (payload) => {
            const row = payload.new as any;
            if (!row) return;

            setProfile((prev) => ({
              ...prev,
              first_name: row.first_name ?? prev.first_name,
              last_name: row.last_name ?? prev.last_name,
              email: row.email ?? prev.email ?? userEmail,
              phone: row.phone ?? prev.phone,
            }));
          }
        )
        .subscribe();

      // ✅ optional: update instantly when other cards dispatch this
      const onProfileUpdated = () => {
        void fetchProfile();
      };
      window.addEventListener("profileUpdated", onProfileUpdated);

      return () => {
        window.removeEventListener("profileUpdated", onProfileUpdated);
      };
    };

    let cleanupListener: (() => void) | undefined;

    void (async () => {
      cleanupListener = await setup();
    })();

    return () => {
      if (channel) supabase.removeChannel(channel);
      if (cleanupListener) cleanupListener();
    };
  }, []);

  if (loading) {
    return (
      <div className="p-5 border border-gray-200 rounded-2xl dark:border-gray-800 lg:p-6">
        <p className="text-gray-500 dark:text-gray-400">Loading profile...</p>
      </div>
    );
  }

  return (
    <div className="p-5 border border-gray-200 rounded-2xl dark:border-gray-800 lg:p-6">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h4 className="text-lg font-semibold text-gray-800 dark:text-white/90 lg:mb-6">
            Personal Information
          </h4>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-7 2xl:gap-x-32">
            <div>
              <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
                First Name
              </p>
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                {profile.first_name || "—"}
              </p>
            </div>

            <div>
              <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
                Last Name
              </p>
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                {profile.last_name || "—"}
              </p>
            </div>

            <div>
              <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
                Email address
              </p>
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                {profile.email || "—"}
              </p>
            </div>

            <div>
              <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
                Phone
              </p>
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                {profile.phone || "—"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
