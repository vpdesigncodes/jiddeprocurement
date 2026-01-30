"use client";
import { useEffect, useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BoxIconLine,
} from "../../icons";
import Badge from "../ui/badge/Badge";
import { supabase } from "../../lib/supabaseClient";

export default function EcommerceMetrics() {
  const [requestCount, setRequestCount] = useState<number>(0);
  const [orderCount, setOrderCount] = useState<number>(0);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCounts = async () => {
      try {
        // ✅ Get current user
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) throw userError;
        if (!user) return;

        // ✅ Count total requests made by user
        const { count: totalRequests, error: requestError } = await supabase
          .from("procurement_requests")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id);

        if (requestError) throw requestError;

        // ✅ Count all orders (status !== "pending")
        const { count: totalOrders, error: orderError } = await supabase
          .from("procurement_requests")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id)
          .neq("status", "pending");

        if (orderError) throw orderError;

        // ✅ Count only pending orders
        const { count: pendingOrders, error: pendingError } = await supabase
          .from("procurement_requests")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("status", "pending");

        if (pendingError) throw pendingError;

        setRequestCount(totalRequests || 0);
        setOrderCount(totalOrders || 0);
        setPendingCount(pendingOrders || 0);
      } catch (err) {
        console.error("Error fetching dashboard metrics:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchCounts();
  }, []);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6">
      {/* <!-- Requests Metric --> */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] md:p-6">
        <div className="flex items-center justify-center w-12 h-12 bg-gray-100 rounded-xl dark:bg-gray-800">
          <BoxIconLine className="text-gray-800 size-6 dark:text-white/90" />
        </div>

        <div className="flex items-end justify-between mt-5">
          <div>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Total Requests
            </span>
            <h4 className="mt-2 font-bold text-gray-800 text-title-sm dark:text-white/90">
              {loading ? "..." : requestCount.toLocaleString()}
            </h4>
          </div>
          <Badge color="success">
            <ArrowUpIcon />
            +11.01%
          </Badge>
        </div>
      </div>

      {/* <!-- Orders Metric --> */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] md:p-6">
        <div className="flex items-center justify-center w-12 h-12 bg-gray-100 rounded-xl dark:bg-gray-800">
          <BoxIconLine className="text-gray-800 size-6 dark:text-white/90" />
        </div>

        <div className="flex items-end justify-between mt-5">
          <div>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Completed Orders
            </span>
            <h4 className="mt-2 font-bold text-gray-800 text-title-sm dark:text-white/90">
              {loading ? "..." : orderCount.toLocaleString()}
              <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">
                ({pendingCount} pending)
              </span>
            </h4>
          </div>

          <Badge color={pendingCount > 0 ? "warning" : "success"}>
            {pendingCount > 0 ? <ArrowDownIcon /> : <ArrowUpIcon />}
            {pendingCount > 0 ? `${pendingCount} pending` : "All clear"}
          </Badge>
        </div>
      </div>
    </div>
  );
}
