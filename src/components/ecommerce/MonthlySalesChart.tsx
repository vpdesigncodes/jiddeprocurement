"use client";
import { useEffect, useState } from "react";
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

export default function RequestsByCategoryChart() {
  const [isOpen, setIsOpen] = useState(false);
  const [data, setData] = useState<RequestCount[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchCategoryData() {
      setLoading(true);
      try {
        // ✅ Get logged-in user
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) throw userError;
        if (!user) return;

        // ✅ Fetch all procurement requests for that user
        const { data: requests, error } = await supabase
          .from("procurement_requests")
          .select("category")
          .eq("user_id", user.id);

        if (error) throw error;

        // ✅ Count how many times each category appears
        const categoryCount: Record<string, number> = {};
        requests.forEach((req) => {
          const cat = req.category || "Uncategorized";
          categoryCount[cat] = (categoryCount[cat] || 0) + 1;
        });

        // ✅ Sort by count (descending)
        const formatted = Object.entries(categoryCount)
          .map(([category, count]) => ({ category, count }))
          .sort((a, b) => b.count - a.count);

        setData(formatted);
      } catch (err) {
        console.error("Error fetching category data:", err);
        setData([]);
      } finally {
        setLoading(false);
      }
    }

    fetchCategoryData();
  }, []);

  const options: ApexOptions = {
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
  };

  const series = [
    {
      name: "Requests",
      data: data.map((d) => d.count),
    },
  ];

  function toggleDropdown() {
    setIsOpen(!isOpen);
  }
  function closeDropdown() {
    setIsOpen(false);
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white px-5 pt-5 dark:border-gray-800 dark:bg-white/[0.03] sm:px-6 sm:pt-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
          Requests by Category
        </h3>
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
