"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabaseClient"; // ✅ adjust path if needed
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "../ui/table";
import Badge from "../ui/badge/Badge";

type ReqStatus =
  | "pending"
  | "processing"
  | "quoted"
  | "approved"
  | "declined"
  | "delivered"
  | "completed"
  | "cancelled"
  | string;

interface RecentRequestRow {
  id: string;
  product_name: string | null;
  category: string | null;
  currency: string | null;
  price_min: number | null;
  price_max: number | null;
  status: ReqStatus | null;
  created_at: string;

  // ✅ added
  product_link: string | null;
  files: any; // text[] / jsonb / string
  urgent: boolean | null;
}

const LIMIT = 6;

function statusColor(status?: string | null) {
  const s = (status || "").toLowerCase();
  if (s === "approved" || s === "completed" || s === "delivered") return "success";
  if (s === "pending" || s === "processing" || s === "quoted") return "warning";
  return "error";
}

function prettyStatus(status?: string | null) {
  if (!status) return "Unknown";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function formatMoneyRange(currency: string | null, min: number | null, max: number | null) {
  const symbol = currency === "USD" ? "$" : currency === "GBP" ? "£" : "₦";
  const hasMin = typeof min === "number" && !Number.isNaN(min);
  const hasMax = typeof max === "number" && !Number.isNaN(max);

  if (!hasMin && !hasMax) return "—";
  if (hasMin && !hasMax) return `${symbol}${min!.toLocaleString()}`;
  if (!hasMin && hasMax) return `${symbol}${max!.toLocaleString()}`;
  return `${symbol}${min!.toLocaleString()} - ${symbol}${max!.toLocaleString()}`;
}

function safeUrl(url?: string | null) {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) return null;
  return trimmed;
}

function getFileUrls(files: any): string[] {
  if (!files) return [];
  if (Array.isArray(files)) return files.filter(Boolean);
  if (typeof files === "string") {
    try {
      const parsed = JSON.parse(files);
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch {
      if (files.startsWith("http")) return [files];
      return [];
    }
  }
  return [];
}

function isImageUrl(url: string) {
  const clean = url.split("?")[0];
  return /\.(png|jpg|jpeg|gif|webp|svg)$/i.test(clean);
}

export default function RecentOrders() {
  const [rows, setRows] = useState<RecentRequestRow[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRecent = async () => {
    try {
      setLoading(true);

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        console.error("Auth error / no user:", userError);
        setRows([]);
        return;
      }

      const { data, error } = await supabase
        .from("procurement_requests")
        .select(
          "id, product_name, category, currency, price_min, price_max, status, created_at, product_link, files, urgent"
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(LIMIT);

      if (error) throw error;

      setRows((data || []) as RecentRequestRow[]);
    } catch (e) {
      console.error("RecentOrders fetch error:", e);
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchRecent();
  }, []);

  // Optional: if you want this to be filterable later, keep this.
  const displayRows = useMemo(() => rows, [rows]);

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white px-4 pb-3 pt-4 dark:border-gray-800 dark:bg-white/[0.03] sm:px-6">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            Recent Orders
          </h3>
          <p className="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">
            Your latest procurement requests
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-theme-sm font-medium text-gray-700 shadow-theme-xs hover:bg-gray-50 hover:text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-white/[0.03] dark:hover:text-gray-200"
          >
            Filter
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-theme-sm font-medium text-gray-700 shadow-theme-xs hover:bg-gray-50 hover:text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-white/[0.03] dark:hover:text-gray-200"
          >
            See all
          </button>
        </div>
      </div>

      <div className="max-w-full overflow-x-auto">
        <Table>
          <TableHeader className="border-y border-gray-100 dark:border-gray-800">
            <TableRow>
              <TableCell
                isHeader
                className="py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400"
              >
                Product
              </TableCell>

              <TableCell
                isHeader
                className="py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400"
              >
                Link
              </TableCell>

              <TableCell
                isHeader
                className="py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400"
              >
                Category
              </TableCell>

              <TableCell
                isHeader
                className="py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400"
              >
                Price Range
              </TableCell>

              <TableCell
                isHeader
                className="py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400"
              >
                Status
              </TableCell>
            </TableRow>
          </TableHeader>

          <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} className="py-6 text-center text-gray-400">
                  Loading recent requests...
                </TableCell>
              </TableRow>
            ) : displayRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-6 text-center text-gray-400">
                  No procurement requests yet
                </TableCell>
              </TableRow>
            ) : (
              displayRows.map((r) => {
                const title = r.product_name || "Unnamed product";
                const firstLetter = title.trim().charAt(0).toUpperCase() || "P";

                const urls = getFileUrls(r.files);
                const firstImage = urls.find(isImageUrl);
                const link = safeUrl(r.product_link);

                return (
                  <TableRow key={r.id}>
                    <TableCell className="py-3">
                      <div className="flex items-center gap-3">
                        {/* Thumbnail */}
                        <div className="h-[50px] w-[50px] overflow-hidden rounded-md bg-gray-100 dark:bg-gray-800">
                          {firstImage ? (
                            <img
                              src={firstImage}
                              className="h-[50px] w-[50px] object-cover"
                              alt={title}
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-gray-700 dark:text-gray-200">
                              <span className="text-lg font-semibold">{firstLetter}</span>
                            </div>
                          )}
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-theme-sm font-medium text-gray-800 dark:text-white/90">
                            {title}
                          </p>
                          <span className="text-theme-xs text-gray-500 dark:text-gray-400">
                            {r.urgent ? "Urgent" : new Date(r.created_at).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="py-3 text-theme-sm text-gray-500 dark:text-gray-400">
                      {link ? (
                        <a
                          href={link}
                          target="_blank"
                          rel="noreferrer"
                          className="underline text-brand-600 hover:text-brand-700"
                        >
                          Open
                        </a>
                      ) : (
                        "—"
                      )}
                    </TableCell>

                    <TableCell className="py-3 text-theme-sm text-gray-500 dark:text-gray-400">
                      {r.category || "—"}
                    </TableCell>

                    <TableCell className="py-3 text-theme-sm text-gray-500 dark:text-gray-400">
                      {formatMoneyRange(r.currency, r.price_min, r.price_max)}
                    </TableCell>

                    <TableCell className="py-3">
                      <Badge size="sm" color={statusColor(r.status)}>
                        {prettyStatus(r.status)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
