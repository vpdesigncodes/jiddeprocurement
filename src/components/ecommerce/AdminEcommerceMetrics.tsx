"use client";
import { useEffect, useState } from "react";
import { GroupIcon, BoxIconLine, ArrowUpIcon, ArrowDownIcon } from "../../icons";
import Badge from "../ui/badge/Badge";
import { supabase } from "../../lib/supabaseClient";

export default function AdminEcommerceMetrics() {
  const [loading, setLoading] = useState(true);

  const [totalUsers, setTotalUsers] = useState(0);
  const [totalRequests, setTotalRequests] = useState(0);
  const [pendingRequests, setPendingRequests] = useState(0);

  useEffect(() => {
    const loadMetrics = async () => {
      try {
        //
        // ✅ FETCH TOTAL USERS
        //
        const { count: usersCount, error: usersError } = await supabase
        .from("profiles")
        .select("id", { count: "exact", head: true });


        if (usersError) throw usersError;
        setTotalUsers(usersCount ?? 0);

        //
        // ✅ FETCH TOTAL PROCUREMENT REQUESTS
        //
        const { count: reqCount, error: reqError } = await supabase
          .from("procurement_requests")
          .select("*", { count: "exact", head: true });

        if (reqError) throw reqError;
        setTotalRequests(reqCount ?? 0);

        //
        // ✅ FETCH ONLY PENDING REQUESTS
        //
        const { count: pendingCount, error: pendingErr } = await supabase
          .from("procurement_requests")
          .select("*", { count: "exact", head: true })
          .eq("status", "pending");

        if (pendingErr) throw pendingErr;
        setPendingRequests(pendingCount ?? 0);
      } catch (err) {
        console.error("Admin metrics error:", err);
      } finally {
        setLoading(false);
      }
    };

    loadMetrics();
  }, []);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6">

      {/* TOTAL USERS */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] md:p-6">
        <div className="flex items-center justify-center w-12 h-12 bg-gray-100 rounded-xl dark:bg-gray-800">
          <GroupIcon className="text-gray-800 size-6 dark:text-white/90" />
        </div>

        <div className="flex items-end justify-between mt-5">
          <div>
            <span className="text-sm text-gray-500 dark:text-gray-400">Total Users</span>
            <h4 className="mt-2 font-bold text-gray-800 text-title-sm dark:text-white/90">
              {loading ? "..." : totalUsers.toLocaleString()}
            </h4>
          </div>

          <Badge color="success">
            <ArrowUpIcon /> +{Math.floor(Math.random() * 10)}%
          </Badge>
        </div>
      </div>

      {/* TOTAL REQUESTS */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] md:p-6">
        <div className="flex items-center justify-center w-12 h-12 bg-gray-100 rounded-xl dark:bg-gray-800">
          <BoxIconLine className="text-gray-800 size-6 dark:text-white/90" />
        </div>

        <div className="flex items-end justify-between mt-5">
          <div>
            <span className="text-sm text-gray-500 dark:text-gray-400">Total Requests</span>
            <h4 className="mt-2 font-bold text-gray-800 text-title-sm dark:text-white/90">
              {loading ? "..." : totalRequests.toLocaleString()}
              <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">
                ({pendingRequests} pending)
              </span>
            </h4>
          </div>

          <Badge color={pendingRequests > 0 ? "warning" : "success"}>
            {pendingRequests > 0 ? <ArrowDownIcon /> : <ArrowUpIcon />}
            {pendingRequests > 0 ? `${pendingRequests} pending` : "All clear"}
          </Badge>
        </div>
      </div>

    </div>
  );
}
