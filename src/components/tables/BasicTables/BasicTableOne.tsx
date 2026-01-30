"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../lib/supabaseClient";
import { useModal } from "../../../hooks/useModal";
import { Modal } from "../../ui/modal";
import Badge from "../../ui/badge/Badge";
import Button from "../../ui/button/Button";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "../../ui/table";

interface ProcurementRequest {
  id: string;
  user_id?: string;

  product_name: string;
  category: string | null;
  quantity: string | null;
  unit: string | null;

  price_min: number | null;
  price_max: number | null;
  currency: string | null;

  status: string | null;
  created_at: string;

  delivery_address?: string | null;
  delivery_date?: string | null;
  expected_delivery_date?: string | null;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
  urgent?: boolean | null;

  admin_notes?: string | null;

  // ✅ added
  product_link?: string | null;
  files?: any; // could be text[] or jsonb or string
}

const statusColor = (status?: string | null) => {
  const s = (status || "").toLowerCase();
  if (s === "approved" || s === "completed" || s === "delivered") return "success";
  if (s === "pending" || s === "processing" || s === "quoted") return "warning";
  if (s === "cancelled" || s === "rejected" || s === "failed") return "error";
  return "warning";
};

const PAGE_SIZE = 10;

function formatMoney(currency: string | null, value: number | null) {
  const symbol = currency === "USD" ? "$" : currency === "GBP" ? "£" : "₦";
  if (typeof value !== "number" || Number.isNaN(value)) return "—";
  return `${symbol}${value.toLocaleString()}`;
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

export default function BasicTableOne() {
  const [requests, setRequests] = useState<ProcurementRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // ✅ filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // ✅ pagination
  const [page, setPage] = useState(1);

  const { isOpen, openModal, closeModal } = useModal();
  const [selectedRequest, setSelectedRequest] = useState<ProcurementRequest | null>(null);

  const fetchRequests = async () => {
    setLoading(true);

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      console.error("Auth error / no user:", userError);
      setRequests([]);
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("procurement_requests")
      .select(
        `id, user_id, product_name, category, quantity, unit, price_min, price_max, currency,
         status, created_at, delivery_address, delivery_date, expected_delivery_date,
         phone, email, notes, urgent, admin_notes, product_link, files`
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching procurement requests:", error);
      setRequests([]);
    } else {
      setRequests((data as ProcurementRequest[]) || []);
    }

    setLoading(false);
  };

  useEffect(() => {
    void fetchRequests();
  }, []);

  const handleViewDetails = (req: ProcurementRequest) => {
    setSelectedRequest(req);
    openModal();
  };

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sf = statusFilter.toLowerCase();

    return requests.filter((r) => {
      const matchesStatus =
        sf === "all" ? true : (r.status || "").toLowerCase() === sf;

      const matchesSearch = !q
        ? true
        : `${r.product_name || ""} ${r.category || ""}`.toLowerCase().includes(q);

      return matchesStatus && matchesSearch;
    });
  }, [requests, search, statusFilter]);

  // Reset to page 1 whenever filter/search changes
  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRequests.length / PAGE_SIZE));
  const pageItems = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredRequests.slice(start, start + PAGE_SIZE);
  }, [filteredRequests, page]);

  const showingText = useMemo(() => {
    if (loading) return "Loading...";
    if (filteredRequests.length === 0) return "Showing 0";
    const start = (page - 1) * PAGE_SIZE + 1;
    const end = Math.min(page * PAGE_SIZE, filteredRequests.length);
    return `Showing ${start}-${end} of ${filteredRequests.length}`;
  }, [loading, filteredRequests.length, page]);

  return (
    <>
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-white/[0.05] dark:bg-white/[0.03]">
        {/* Controls */}
        <div className="flex flex-col gap-3 border-b border-gray-100 p-4 dark:border-white/[0.05] sm:flex-row sm:items-center sm:justify-between">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search product or category..."
            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 sm:max-w-[360px]"
          />

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 sm:w-[220px]"
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="processing">Processing</option>
              <option value="quoted">Quoted</option>
              <option value="approved">Approved</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="delivered">Delivered</option>
              <option value="declined">Declined</option>
            </select>

            {/* Pagination controls */}
            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {showingText}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={loading || page <= 1}
                className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
              >
                Prev
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={loading || page >= totalPages}
                className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        <div className="max-w-full overflow-x-auto">
          <Table>
            <TableHeader className="border-b border-gray-100 dark:border-white/[0.05]">
              <TableRow>
                <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs">
                  Product
                </TableCell>

                <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs">
                  Link
                </TableCell>

                <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs">
                  Category
                </TableCell>

                <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs">
                  Quantity
                </TableCell>

                <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs">
                  Price Range
                </TableCell>

                <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs">
                  Status
                </TableCell>

                <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs">
                  Date
                </TableCell>

                <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs">
                  Actions
                </TableCell>
              </TableRow>
            </TableHeader>

            <TableBody className="divide-y divide-gray-100 dark:divide-white/[0.05]">
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="px-5 py-6 text-center text-gray-400">
                    Loading requests...
                  </TableCell>
                </TableRow>
              ) : pageItems.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="px-5 py-6 text-center text-gray-400">
                    No procurement requests found
                  </TableCell>
                </TableRow>
              ) : (
                pageItems.map((req) => {
                  const urls = getFileUrls(req.files);
                  const firstImage = urls.find(isImageUrl);
                  const link = safeUrl(req.product_link);

                  return (
                    <TableRow key={req.id}>
                      {/* Product + thumb */}
                      <TableCell className="px-5 py-4 text-gray-800 dark:text-white/90">
                        <div className="flex items-center gap-3">
                          <div className="h-[44px] w-[44px] overflow-hidden rounded-md bg-gray-100 dark:bg-gray-800">
                            {firstImage ? (
                              <img
                                src={firstImage}
                                alt={req.product_name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-sm font-semibold text-gray-600 dark:text-gray-200">
                                {(req.product_name || "P").trim().charAt(0).toUpperCase()}
                              </div>
                            )}
                          </div>

                          <div className="min-w-0">
                            <p className="truncate font-medium">{req.product_name}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                              {req.urgent ? "Urgent" : "Normal"}
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      {/* Link */}
                      <TableCell className="px-5 py-4 text-gray-500 dark:text-gray-400">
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

                      <TableCell className="px-5 py-4 text-gray-500 dark:text-gray-400">
                        {req.category || "—"}
                      </TableCell>

                      <TableCell className="px-5 py-4 text-gray-500 dark:text-gray-400">
                        {(req.quantity || "—") + " " + (req.unit || "")}
                      </TableCell>

                      <TableCell className="px-5 py-4 text-gray-500 dark:text-gray-400">
                        {formatMoney(req.currency, req.price_min)} {" - "} {formatMoney(req.currency, req.price_max)}
                      </TableCell>

                      <TableCell className="px-5 py-4">
                        <Badge size="sm" color={statusColor(req.status)}>
                          {req.status || "—"}
                        </Badge>
                      </TableCell>

                      <TableCell className="px-5 py-4 text-gray-500 dark:text-gray-400">
                        {new Date(req.created_at).toLocaleDateString()}
                      </TableCell>

                      <TableCell className="px-5 py-4">
                        <Button size="sm" onClick={() => handleViewDetails(req)}>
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

      <Modal isOpen={isOpen} onClose={closeModal} className="max-w-[700px] m-4">
        {selectedRequest && (
          <div className="relative w-full p-4 overflow-y-auto bg-white rounded-3xl dark:bg-gray-900 lg:p-10">
            <h3 className="mb-4 text-xl font-semibold text-gray-800 dark:text-white">
              Request Details
            </h3>

            {/* Product link + image gallery */}
            <div className="mb-5 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                Product link
              </p>

              {safeUrl(selectedRequest.product_link) ? (
                <a
                  href={safeUrl(selectedRequest.product_link)!}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-block text-sm font-medium underline text-brand-600 hover:text-brand-700"
                >
                  Open product link
                </a>
              ) : (
                <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">—</p>
              )}

              {getFileUrls(selectedRequest.files).filter(isImageUrl).length > 0 && (
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {getFileUrls(selectedRequest.files)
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

            {/* Admin Notes block */}
            <div className="mb-5 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                Admin Notes
              </p>
              <p className="mt-1 text-sm font-medium text-gray-800 dark:text-gray-200">
                {selectedRequest.admin_notes?.trim()
                  ? selectedRequest.admin_notes
                  : "—"}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {Object.entries(selectedRequest)
                .filter(([key]) => !["files", "admin_notes", "user_id"].includes(key))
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

            <div className="flex justify-end mt-6">
              <Button variant="outline" onClick={closeModal}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
