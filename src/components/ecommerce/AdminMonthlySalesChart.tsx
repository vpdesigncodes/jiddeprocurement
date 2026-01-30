"use client";

import { useEffect, useMemo, useState } from "react";
import Chart from "react-apexcharts";
import { ApexOptions } from "apexcharts";
import { Dropdown } from "../ui/dropdown/Dropdown";
import { DropdownItem } from "../ui/dropdown/DropdownItem";
import { MoreDotIcon } from "../../icons";
import { supabase } from "../../lib/supabaseClient";

interface RequestCount {
  category: string;
  count: number;
}

const TOP_N = 10; // change to 0 if you want ALL

export default function AdminRequestsByCategoryChart() {
  const [isOpen, setIsOpen] = useState(false);
  const [data, setData] = useState<RequestCount[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchCategoryData() {
      setLoading(true);

      try {
        // ✅ must be logged in (and ideally admin)
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) throw userError;
        if (!user) {
          setData([]);
          return;
        }

        // (optional) check role - remove if you already protect route with RLS/UI
        const { data: profile, error: profErr } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();

        if (profErr) throw profErr;
        if (profile?.role !== "admin") {
          setData([]);
          return;
        }

        // ✅ Fetch ALL procurement requests categories (no user_id filter)
        // If you have lots of rows, consider doing a SQL view or RPC later.
        const { data: requests, error } = await supabase
          .from("procurement_requests")
          .select("category");

        if (error) throw error;

        // ✅ Count categories
        const categoryCount: Record<string, number> = {};
        (requests || []).forEach((req: any) => {
          const cat = (req?.category || "").trim() || "Uncategorized";
          categoryCount[cat] = (categoryCount[cat] || 0) + 1;
        });

        // ✅ Sort by count desc
        const sorted = Object.entries(categoryCount)
          .map(([category, count]) => ({ category, count }))
          .sort((a, b) => b.count - a.count);

        // ✅ optional: top N + combine rest into "Other"
        let finalData = sorted;

        if (TOP_N > 0 && sorted.length > TOP_N) {
          const top = sorted.slice(0, TOP_N);
          const rest = sorted.slice(TOP_N);
          const otherCount = rest.reduce((acc, x) => acc + x.count, 0);

          finalData = otherCount > 0 ? [...top, { category: "Other", count: otherCount }] : top;
        }

        setData(finalData);
      } catch (err) {
        console.error("Admin category chart error:", err);
        setData([]);
      } finally {
        setLoading(false);
      }
    }

    void fetchCategoryData();
  }, []);

  const options: ApexOptions = useMemo(
    () => ({
      colors: ["#465fff"],
      chart: {
        fontFamily: "Outfit, sans-serif",
        type: "bar",
        height: 180,
        toolbar: { show: false },
      },
      plotOptions: {
        bar: {
          horizontal: false,
          columnWidth: "40%",
          borderRadius: 6,
          borderRadiusApplication: "end",
        },
      },
      dataLabels: { enabled: false },
      stroke: { show: true, width: 4, colors: ["transparent"] },
      xaxis: {
        categories: data.map((d) => d.category),
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
      yaxis: { title: { text: undefined } },
      grid: { yaxis: { lines: { show: true } } },
      fill: { opacity: 1 },
      tooltip: { y: { formatter: (val: number) => `${val} requests` } },
      legend: { show: false },
    }),
    [data]
  );

  const series = useMemo(
    () => [
      {
        name: "Requests",
        data: data.map((d) => d.count),
      },
    ],
    [data]
  );

  function toggleDropdown() {
    setIsOpen((p) => !p);
  }
  function closeDropdown() {
    setIsOpen(false);
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white px-5 pt-5 dark:border-gray-800 dark:bg-white/[0.03] sm:px-6 sm:pt-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            Requests by Category (All Users)
          </h3>
          <p className="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">
            Combined category distribution across all users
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
              View More
            </DropdownItem>
          </Dropdown>
        </div>
      </div>

      <div className="max-w-full overflow-x-auto custom-scrollbar">
        {loading ? (
          <p className="text-center py-8 text-gray-500 dark:text-gray-400 text-sm">
            Loading chart data...
          </p>
        ) : data.length === 0 ? (
          <p className="text-center py-8 text-gray-500 dark:text-gray-400 text-sm">
            No requests yet.
          </p>
        ) : (
          <div className="-ml-5 min-w-[650px] xl:min-w-full pl-2">
            <Chart options={options} series={series} type="bar" height={180} />
          </div>
        )}
      </div>
    </div>
  );
}
