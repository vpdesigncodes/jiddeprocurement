"use client";

import Chart from "react-apexcharts";
import { ApexOptions } from "apexcharts";
import { useState, useEffect, useMemo } from "react";
import { Dropdown } from "../ui/dropdown/Dropdown";
import { DropdownItem } from "../ui/dropdown/DropdownItem";
import { MoreDotIcon } from "../../icons";
import { supabase } from "../../lib/supabaseClient";

type ReqRow = {
  price_min: number | null;
  price_max: number | null;
  created_at: string;
  currency?: string | null;
};

export default function MonthlyTarget() {
  const [isOpen, setIsOpen] = useState(false);
  const [monthTotal, setMonthTotal] = useState<number>(0);
  const [todayTotal, setTodayTotal] = useState<number>(0);
  const [percentage, setPercentage] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // Launch-safe fixed target (we’ll make dynamic later)
  const monthlyTarget = 2_000_000;

  // For display — if you support multi-currency later, we’ll adjust logic
  const currencySymbol = "₦";

  // Decide how to turn a request into “volume”
  const requestValue = useMemo(() => {
    // pick max; if no max, pick min; else 0
    return (r: ReqRow) => (r.price_max ?? r.price_min ?? 0);
  }, []);

  useEffect(() => {
    const fetchProcurementData = async () => {
      try {
        setLoading(true);

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) throw userError;
        if (!user) return;

        // ✅ Check role
        const { data: profile, error: profErr } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();

        if (profErr) throw profErr;

        const isAdmin = profile?.role === "admin";

        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

        // Build base query
        const baseSelect = "price_min, price_max, created_at";

        // ✅ This Month
        let monthQuery = supabase
          .from("procurement_requests")
          .select(baseSelect)
          .gte("created_at", startOfMonth.toISOString());

        if (!isAdmin) monthQuery = monthQuery.eq("user_id", user.id);

        const { data: monthData, error: monthError } = await monthQuery;
        if (monthError) throw monthError;

        // ✅ Today
        let todayQuery = supabase
          .from("procurement_requests")
          .select(baseSelect)
          .gte("created_at", startOfToday.toISOString());

        if (!isAdmin) todayQuery = todayQuery.eq("user_id", user.id);

        const { data: todayData, error: todayError } = await todayQuery;
        if (todayError) throw todayError;

        const monthSum =
          (monthData as ReqRow[] | null)?.reduce((acc, row) => acc + requestValue(row), 0) || 0;

        const todaySum =
          (todayData as ReqRow[] | null)?.reduce((acc, row) => acc + requestValue(row), 0) || 0;

        const percentNum =
          monthlyTarget > 0 ? Math.min((monthSum / monthlyTarget) * 100, 100) : 0;

        setMonthTotal(monthSum);
        setTodayTotal(todaySum);
        setPercentage(Number(percentNum.toFixed(1)));
      } catch (err) {
        console.error("Error fetching procurement data:", err);
        // Keep UI stable
        setMonthTotal(0);
        setTodayTotal(0);
        setPercentage(0);
      } finally {
        setLoading(false);
      }
    };

    void fetchProcurementData();
  }, [requestValue]);

  const options: ApexOptions = {
    colors: ["#465FFF"],
    chart: {
      fontFamily: "Outfit, sans-serif",
      type: "radialBar",
      height: 330,
      sparkline: { enabled: true },
    },
    plotOptions: {
      radialBar: {
        startAngle: -85,
        endAngle: 85,
        hollow: { size: "80%" },
        track: { background: "#E4E7EC", strokeWidth: "100%", margin: 5 },
        dataLabels: {
          name: { show: false },
          value: {
            fontSize: "36px",
            fontWeight: "600",
            offsetY: -40,
            color: "#1D2939",
            formatter: (val) => `${val}%`,
          },
        },
      },
    },
    fill: { type: "solid", colors: ["#465FFF"] },
    stroke: { lineCap: "round" },
    labels: ["Progress"],
  };

  function toggleDropdown() {
    setIsOpen(!isOpen);
  }
  function closeDropdown() {
    setIsOpen(false);
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-gray-100 dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="px-5 pt-5 bg-white shadow-default rounded-2xl pb-11 dark:bg-gray-900 sm:px-6 sm:pt-6">
        <div className="flex justify-between">
          <div>
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              Monthly Procurement Volume
            </h3>
            <p className="mt-1 text-gray-500 text-theme-sm dark:text-gray-400">
              Progress toward your monthly spending goal
            </p>
          </div>

          <div className="relative inline-block">
            <button className="dropdown-toggle" onClick={toggleDropdown}>
              <MoreDotIcon className="text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 size-6" />
            </button>
            <Dropdown isOpen={isOpen} onClose={closeDropdown} className="w-40 p-2">
              <DropdownItem
                onItemClick={closeDropdown}
                className="flex w-full font-normal text-left text-gray-500 rounded-lg hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-300"
              >
                View Details
              </DropdownItem>
            </Dropdown>
          </div>
        </div>

        <div className="relative">
          <div className="max-h-[330px]" id="chartDarkStyle">
            <Chart
              options={options}
              series={[loading ? 0 : percentage]}
              type="radialBar"
              height={330}
            />
          </div>

          <span className="absolute left-1/2 top-full -translate-x-1/2 -translate-y-[95%] rounded-full bg-success-50 px-3 py-1 text-xs font-medium text-success-600 dark:bg-success-500/15 dark:text-success-500">
            {loading ? "..." : `+${percentage.toFixed(1)}%`}
          </span>
        </div>

        <p className="mx-auto mt-10 w-full max-w-[380px] text-center text-sm text-gray-500 sm:text-base">
          {loading
            ? "Loading your data..."
            : `You've procured ${currencySymbol}${monthTotal.toLocaleString()} this month — ${
                percentage >= 100 ? "Target achieved!" : "keep it up!"
              }`}
        </p>
      </div>

      <div className="flex items-center justify-center gap-5 px-6 py-3.5 sm:gap-8 sm:py-5">
        <div>
          <p className="mb-1 text-center text-gray-500 text-theme-xs dark:text-gray-400 sm:text-sm">
            Target
          </p>
          <p className="text-lg font-semibold text-gray-800 dark:text-white/90 sm:text-xl">
            {currencySymbol}{monthlyTarget.toLocaleString()}
          </p>
        </div>

        <div className="w-px bg-gray-200 h-7 dark:bg-gray-800"></div>

        <div>
          <p className="mb-1 text-center text-gray-500 text-theme-xs dark:text-gray-400 sm:text-sm">
            This Month
          </p>
          <p className="text-lg font-semibold text-gray-800 dark:text-white/90 sm:text-xl">
            {currencySymbol}{monthTotal.toLocaleString()}
          </p>
        </div>

        <div className="w-px bg-gray-200 h-7 dark:bg-gray-800"></div>

        <div>
          <p className="mb-1 text-center text-gray-500 text-theme-xs dark:text-gray-400 sm:text-sm">
            Today
          </p>
          <p className="text-lg font-semibold text-gray-800 dark:text-white/90 sm:text-xl">
            {currencySymbol}{todayTotal.toLocaleString()}
          </p>
        </div>
      </div>
    </div>
  );
}
