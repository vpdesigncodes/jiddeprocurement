"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import PageBreadcrumb from "../components/common/PageBreadCrumb";
import UserMetaCard from "../components/UserProfile/UserMetaCard";
import UserInfoCard from "../components/UserProfile/UserInfoCard";
import UserAddressCard from "../components/UserProfile/UserAddressCard";
import BillingCard from "../components/UserProfile/BillingCard";
import AdminUsers from "../components/UserProfile/AdminUsers";
import PageMeta from "../components/common/PageMeta";

export default function UserProfiles() {
  const [role, setRole] = useState<string>("user");
  const [loadingRole, setLoadingRole] = useState(true);

  useEffect(() => {
    const fetchRole = async () => {
      setLoadingRole(true);
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError || !user) {
          console.error("Error fetching user:", userError);
          setRole("user");
          return;
        }

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();

        if (profileError) console.error("Error fetching profile:", profileError);

        setRole(profile?.role || "user");
      } catch (err) {
        console.error("Unexpected error:", err);
        setRole("user");
      } finally {
        setLoadingRole(false);
      }
    };

    void fetchRole();
  }, []);

  const isAdmin = role === "admin";

  return (
    <>
      <PageMeta
          title="My Profile | Jidde Procurement"
          description="Manage your Jidde Procurement profile, update account details, and control your preferences securely from your dashboard."
      />


      <PageBreadcrumb pageTitle="Profile" />

      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] lg:p-6">
        <h3 className="mb-5 text-lg font-semibold text-gray-800 dark:text-white/90 lg:mb-7">
          Profile
        </h3>

        <div className="space-y-6">
          <UserMetaCard />
          <UserInfoCard />
          <UserAddressCard />
          <BillingCard />

          {/* ✅ Only admins can see the users table */}
          {!loadingRole && isAdmin ? <AdminUsers /> : null}
        </div>
      </div>
    </>
  );
}
