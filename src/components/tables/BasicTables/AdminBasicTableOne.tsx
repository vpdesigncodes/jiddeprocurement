"use client";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../lib/supabaseClient";
import { useModal } from "../../../hooks/useModal";
import { Modal } from "../../ui/modal";
import Badge from "../../ui/badge/Badge";
import Button from "../../ui/button/Button";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "../../ui/table";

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

type ProcurementRequestRow = {
  id: string;
  user_id: string | null;

  product_name: string | null;
  category: string | null;

  quantity: string | null;
  unit: string | null;

  currency: string | null;
  price_min: number | null;
  price_max: number | null;

  status: ReqStatus | null;
  created_at: string;

  delivery_address: string | null;
  delivery_date: string | null;
  expected_delivery_date: string | null;

  phone: string | null;
  email: string | null;

  notes: string | null;
  urgent: boolean | null;

  admin_notes: string | null;

  product_link: string | null;
  files: any;
};

const PAGE_SIZE = 10;

function statusColor(status?: string | null) {
  const s = (status || "").toLowerCase();
  if (s === "approved" || s === "completed" || s === "delivered") return "success";
  if (s === "pending" || s === "processing" || s === "quoted") return "warning";
  if (s === "cancelled" || s === "declined" || s === "rejected" || s === "failed")
    return "error";
  return "warning";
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

function safeUrl(url?: string | null) {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) return null;
  return trimmed;
}

export default function AdminBasicTableOne() {
  const [rows, setRows] = useState<ProcurementRequestRow[]>([]);
  const [loading, setLoading] = useState(true);

  // controls
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // pagination (server)
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  // modal
  const { isOpen, openModal, closeModal } = useModal();
  const [selected, setSelected] = useState<ProcurementRequestRow | null>(null);

  // editable modal fields
  const [editStatus, setEditStatus] = useState<string>("pending");
  const [editAdminNotes, setEditAdminNotes] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const checkIsAdmin = async () => {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) return false;

    const { data: me, error: meErr } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (meErr) return false;
    return (me?.role || "").toLowerCase() === "admin";
  };

  const fetchPage = async (nextPage: number) => {
    try {
      setLoading(true);

      // ✅ ensure only admin sees this
      const isAdmin = await checkIsAdmin();
      if (!isAdmin) {
        setRows([]);
        setTotalCount(0);
        setPage(1);
        return;
      }

      const from = (nextPage - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      let query = supabase
        .from("procurement_requests")
        .select(
          `id, user_id, product_name, category, quantity, unit, currency, price_min, price_max,
           status, created_at, delivery_address, delivery_date, expected_delivery_date,
           phone, email, notes, urgent, admin_notes, product_link, files`,
          { count: "exact" }
        )
        .order("created_at", { ascending: false });

      const q = search.trim();
      if (q) query = query.or(`product_name.ilike.%${q}%,category.ilike.%${q}%`);

      const sf = statusFilter.toLowerCase();
      if (sf !== "all") query = query.eq("status", sf);

      const { data, error, count } = await query.range(from, to);
      if (error) throw error;

      setRows((data || []) as ProcurementRequestRow[]);
      setTotalCount(count || 0);
      setPage(nextPage);
    } catch (e) {
      console.error("AdminBasicTable fetch error:", e);
      setRows([]);
      setTotalCount(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void fetchPage(1), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, statusFilter]);

  const showingText = useMemo(() => {
    if (loading) return "Loading...";
    if (totalCount === 0) return "Showing 0";
    const start = (page - 1) * PAGE_SIZE + 1;
    const end = Math.min(page * PAGE_SIZE, totalCount);
    return `Showing ${start}-${end} of ${totalCount}`;
  }, [loading, page, totalCount]);

  const openDetails = (row: ProcurementRequestRow) => {
    setSelected(row);
    setEditStatus((row.status || "pending") as string);
    setEditAdminNotes(row.admin_notes || "");
    openModal();
  };

  const saveAdminUpdate = async () => {
    if (!selected) return;
    setSaving(true);

    try {
      const isAdmin = await checkIsAdmin();
      if (!isAdmin) {
        alert("Not allowed.");
        return;
      }

      const { error } = await supabase
        .from("procurement_requests")
        .update({ status: editStatus, admin_notes: editAdminNotes })
        .eq("id", selected.id);

      if (error) throw error;

      setRows((prev) =>
        prev.map((r) =>
          r.id === selected.id ? { ...r, status: editStatus, admin_notes: editAdminNotes } : r
        )
      );
      setSelected((prev) =>
        prev ? { ...prev, status: editStatus, admin_notes: editAdminNotes } : prev
      );

      closeModal();
    } catch (e) {
      console.error("Save admin update error:", e);
      alert("Failed to save changes. Check console.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-white/[0.05] dark:bg-white/[0.03]">
        {/* Controls */}
        <div className="flex flex-col gap-3 border-b border-gray-100 p-4 dark:border-white/[0.05] sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              Recent Procurement Requests
            </h3>
            <p className="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">
              Latest requests submitted by all users
            </p>
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product or category..."
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 sm:w-[260px]"
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 sm:w-[190px]"
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="processing">Processing</option>
              <option value="quoted">Quoted</option>
              <option value="approved">Approved</option>
              <option value="delivered">Delivered</option>
              <option value="declined">Declined</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        {/* Pagination bar (top) */}
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <p className="text-xs text-gray-500 dark:text-gray-400">{showingText}</p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchPage(Math.max(1, page - 1))}
              disabled={loading || page <= 1}
              className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
            >
              Prev
            </button>

            <span className="text-xs text-gray-600 dark:text-gray-300">
              Page <b>{page}</b> / {totalPages}
            </span>

            <button
              type="button"
              onClick={() => void fetchPage(Math.min(totalPages, page + 1))}
              disabled={loading || page >= totalPages}
              className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
            >
              Next
            </button>
          </div>
        </div>

        {/* ✅ Responsive wrapper + padding so content isn't glued to edges */}
        <div className="max-w-full overflow-x-auto">
          <div className="min-w-[980px] px-4 pb-2">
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
                    Category
                  </TableCell>

                  <TableCell
                    isHeader
                    className="py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400"
                  >
                    Quantity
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

                  <TableCell
                    isHeader
                    className="py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400"
                  >
                    Date
                  </TableCell>

                  <TableCell
                    isHeader
                    className="py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400"
                  >
                    Action
                  </TableCell>
                </TableRow>
              </TableHeader>

              <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-6 text-center text-gray-400">
                      Loading requests...
                    </TableCell>
                  </TableRow>
                ) : rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-6 text-center text-gray-400">
                      No procurement requests found
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((r) => {
                    const title = r.product_name || "Unnamed product";
                    const firstLetter = title.trim().charAt(0).toUpperCase() || "P";
                    const urls = getFileUrls(r.files);
                    const firstImage = urls.find(isImageUrl);

                    return (
                      <TableRow key={r.id}>
                        <TableCell className="py-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-[50px] w-[50px] items-center justify-center overflow-hidden rounded-md bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200">
                              {firstImage ? (
                                <img
                                  src={firstImage}
                                  alt={title}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <span className="text-lg font-semibold">{firstLetter}</span>
                              )}
                            </div>

                            <div className="min-w-0">
                              <p className="truncate text-theme-sm font-medium text-gray-800 dark:text-white/90">
                                {title}
                              </p>
                              <span className="text-theme-xs text-gray-500 dark:text-gray-400">
                                {r.urgent ? "Urgent" : "Normal"}
                              </span>
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="py-3 text-theme-sm text-gray-500 dark:text-gray-400">
                          {r.category || "—"}
                        </TableCell>

                        <TableCell className="py-3 text-theme-sm text-gray-500 dark:text-gray-400">
                          {(r.quantity || "—") + (r.unit ? ` ${r.unit}` : "")}
                        </TableCell>

                        <TableCell className="py-3 text-theme-sm text-gray-500 dark:text-gray-400">
                          {formatMoneyRange(r.currency, r.price_min, r.price_max)}
                        </TableCell>

                        <TableCell className="py-3">
                          <Badge size="sm" color={statusColor(r.status)}>
                            {prettyStatus(r.status)}
                          </Badge>
                        </TableCell>

                        <TableCell className="py-3 text-theme-sm text-gray-500 dark:text-gray-400">
                          {new Date(r.created_at).toLocaleDateString()}
                        </TableCell>

                        <TableCell className="py-3">
                          <Button size="sm" onClick={() => openDetails(r)}>
                            View
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Pagination bar (bottom) */}
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <p className="text-xs text-gray-500 dark:text-gray-400">{showingText}</p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchPage(Math.max(1, page - 1))}
              disabled={loading || page <= 1}
              className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
            >
              Prev
            </button>

            <span className="text-xs text-gray-600 dark:text-gray-300">
              Page <b>{page}</b> / {totalPages}
            </span>

            <button
              type="button"
              onClick={() => void fetchPage(Math.min(totalPages, page + 1))}
              disabled={loading || page >= totalPages}
              className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* ✅ Scrollable Modal */}
      <Modal isOpen={isOpen} onClose={closeModal} className="max-w-[760px] m-4">
        {selected && (
          <div className="relative w-full rounded-3xl bg-white dark:bg-gray-900">
            {/* sticky header */}
            <div className="sticky top-0 z-10 rounded-t-3xl border-b border-gray-100 bg-white px-4 py-4 dark:border-gray-800 dark:bg-gray-900 lg:px-10">
              <h3 className="text-xl font-semibold text-gray-800 dark:text-white">
                Request Details
              </h3>
            </div>

            {/* scroll body */}
            <div className="max-h-[75vh] overflow-y-auto p-4 lg:p-10">
              {/* Product link + attachments */}
              <div className="mb-5 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800">
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                  Product link
                </p>

                {safeUrl(selected.product_link) ? (
                  <a
                    href={safeUrl(selected.product_link)!}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block text-sm font-medium underline text-brand-600 hover:text-brand-700"
                  >
                    Open product link
                  </a>
                ) : (
                  <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">—</p>
                )}

                {getFileUrls(selected.files).filter(isImageUrl).length > 0 && (
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {getFileUrls(selected.files)
                      .filter(isImageUrl)
                      .map((url) => (
                        <a key={url} href={url} target="_blank" rel="noreferrer">
                          <img
                            src={url}
                            className="h-36 w-full rounded-lg object-cover"
                            alt="attachment"
                          />
                        </a>
                      ))}
                  </div>
                )}
              </div>

              {/* Admin Controls */}
              <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                    Update Status
                  </p>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="mt-2 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                  >
                    <option value="pending">Pending</option>
                    <option value="processing">Processing</option>
                    <option value="quoted">Quoted</option>
                    <option value="approved">Approved</option>
                    <option value="delivered">Delivered</option>
                    <option value="declined">Declined</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800">
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                    Current Status
                  </p>
                  <div className="mt-2">
                    <Badge size="sm" color={statusColor(selected.status)}>
                      {prettyStatus(selected.status)}
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Admin Notes */}
              <div className="mb-6 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800">
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                  Admin Notes (visible to user)
                </p>
                <textarea
                  value={editAdminNotes}
                  onChange={(e) => setEditAdminNotes(e.target.value)}
                  placeholder="Type feedback / quote / next steps for the user..."
                  className="mt-2 h-24 w-full resize-none rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                />
              </div>

              {/* Full details */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {Object.entries(selected)
                  .filter(([key]) => !["files"].includes(key))
                  .map(([key, value]) => (
                    <div key={key}>
                      <p className="text-xs text-gray-500 capitalize">
                        {key.replaceAll("_", " ")}
                      </p>
                      <p className="text-sm font-medium text-gray-800 dark:text-gray-200">
                        {value === null || value === "" ? "—" : String(value)}
                      </p>
                    </div>
                  ))}
              </div>
            </div>

            {/* sticky footer */}
            <div className="sticky bottom-0 z-10 flex justify-end gap-3 rounded-b-3xl border-t border-gray-100 bg-white px-4 py-4 dark:border-gray-800 dark:bg-gray-900 lg:px-10">
              <Button variant="outline" onClick={closeModal}>
                Close
              </Button>
              <Button size="sm" onClick={() => void saveAdminUpdate()} disabled={saving}>
                {saving ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
