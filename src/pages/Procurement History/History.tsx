"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";

import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import ComponentCard from "../../components/common/ComponentCard";
import PageMeta from "../../components/common/PageMeta";

import BasicTableOne from "../../components/tables/BasicTables/BasicTableOne";
import AdminBasicTableOne from "../../components/tables/BasicTables/AdminBasicTableOne";

export default function History() {
  const [role, setRole] = useState<string>("user");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRole = async () => {
      setLoading(true);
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
        setLoading(false);
      }
    };

    void fetchRole();
  }, []);

  const isAdmin = (role || "").toLowerCase() === "admin";

  // ✅ same method as Home
  const TableComp = isAdmin ? AdminBasicTableOne : BasicTableOne;

  const renderSkeleton = () => (
    <div className="animate-pulse rounded-xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="h-5 w-40 rounded bg-gray-200 dark:bg-gray-700" />
      <div className="mt-4 h-10 w-full rounded bg-gray-200 dark:bg-gray-700" />
      <div className="mt-3 h-48 w-full rounded bg-gray-200 dark:bg-gray-700" />
    </div>
  );

  return (
    <>
      <PageMeta
        title="History | Jidde Procurement"
        description="View your procurement history, track requests, and review past activity on your Jidde Procurement dashboard."
      />

      <PageBreadcrumb pageTitle="History" />

      <div className="space-y-6">
        <ComponentCard title={isAdmin ? "Admin Table" : "My Requests"}>
          {loading ? renderSkeleton() : <TableComp />}
        </ComponentCard>
      </div>
    </>
  );
}
