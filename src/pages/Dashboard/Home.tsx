"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";

import EcommerceMetrics from "../../components/ecommerce/EcommerceMetrics";
import AdminEcommerceMetrics from "../../components/ecommerce/AdminEcommerceMetrics";

import AdminMonthlyTarget from "../../components/ecommerce/AdminMonthlyTarget";
import MonthlyTarget from "../../components/ecommerce/MonthlyTarget";

import MonthlySalesChart from "../../components/ecommerce/MonthlySalesChart";
import AdminMonthlySalesChart from "../../components/ecommerce/AdminMonthlySalesChart";

import RecentOrders from "../../components/ecommerce/RecentOrders";
import AdminRecentOrders from "../../components/ecommerce/AdminRecentOrders";

import PageMeta from "../../components/common/PageMeta";

export default function Home() {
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

  const renderSkeleton = () => (
    <div className="grid grid-cols-12 gap-4 md:gap-6 animate-pulse">
      <div className="col-span-12 space-y-6 xl:col-span-7">
        <div className="h-28 bg-gray-200 dark:bg-gray-700 rounded-xl" />
        <div className="h-64 bg-gray-200 dark:bg-gray-700 rounded-xl" />
      </div>
      <div className="col-span-12 xl:col-span-5 space-y-6">
        <div className="h-48 bg-gray-200 dark:bg-gray-700 rounded-xl" />
      </div>
      <div className="col-span-12 space-y-6">
        <div className="h-40 bg-gray-200 dark:bg-gray-700 rounded-xl" />
      </div>
    </div>
  );

  const isAdmin = role === "admin";

  const Metrics = isAdmin ? AdminEcommerceMetrics : EcommerceMetrics;
  const Target = isAdmin ? AdminMonthlyTarget : MonthlyTarget;
  const Orders = isAdmin ? AdminRecentOrders : RecentOrders;

  // ✅ this is what you were missing
  const SalesChart = isAdmin ? AdminMonthlySalesChart : MonthlySalesChart;

  return (
    <>
      <PageMeta
        title="Dashboard | Jidde Procurement"
        description="View procurement activity, track requests, monitor deliveries, and manage operations from your Jidde Procurement dashboard."
      />


      {loading ? (
        renderSkeleton()
      ) : (
        <div className="grid grid-cols-12 gap-4 md:gap-6">
          <div className="col-span-12 space-y-6 xl:col-span-7">
            <Metrics />
            <SalesChart />
          </div>

          <div className="col-span-12 xl:col-span-5 space-y-6">
            <Target />
          </div>

          <div className="col-span-12 space-y-6">
            <Orders />
          </div>
        </div>
      )}
    </>
  );
}
