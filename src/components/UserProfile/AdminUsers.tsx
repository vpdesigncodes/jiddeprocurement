"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { useModal } from "../../hooks/useModal";
import { Modal } from "../ui/modal";
import Badge from "../ui/badge/Badge";
import Button from "../ui/button/Button";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "../ui/table";

type Role = "user" | "admin" | string;

type ProfileRowLite = {
  id: string;
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  phone?: string | null;
  role?: Role | null;
  premium_expires_at?: string | null;
  created_at?: string | null;
};

// ✅ modal will show everything (address, nin, etc)
type ProfileRowFull = Record<string, any>;

const PAGE_SIZE = 10;

function isPremiumActive(expiresAt?: string | null) {
  if (!expiresAt) return false;
  return new Date(expiresAt).getTime() > Date.now();
}

function roleColor(role?: string | null) {
  const r = (role || "").toLowerCase();
  if (r === "admin") return "success";
  return "warning";
}

function safeText(v?: string | null) {
  const t = (v || "").trim();
  return t ? t : "—";
}

function displayName(u: ProfileRowLite) {
  const first = (u.first_name || "").trim();
  const last = (u.last_name || "").trim();
  const combo = `${first} ${last}`.trim();
  if (combo) return combo;

  const email = (u.email || "").trim();
  if (email) return email.split("@")[0];

  return "User";
}

function prettyKey(key: string) {
  return key.replaceAll("_", " ");
}

function formatValue(value: any) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

export default function AdminUsers() {
  const [users, setUsers] = useState<ProfileRowLite[]>([]);
  const [loading, setLoading] = useState(true);

  // controls
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all"); // all | admin | user
  const [premiumFilter, setPremiumFilter] = useState("all"); // all | active | expired | none

  // pagination
  const [page, setPage] = useState(1);

  // modal
  const { isOpen, openModal, closeModal } = useModal();
  const [selectedLite, setSelectedLite] = useState<ProfileRowLite | null>(null);

  // ✅ full profile data for modal
  const [selectedFull, setSelectedFull] = useState<ProfileRowFull | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const fetchUsers = async () => {
    try {
      setLoading(true);

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        console.error("Auth error / no user:", userError);
        setUsers([]);
        return;
      }

      // Confirm admin
      const { data: me, error: meErr } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (meErr) {
        console.error("Profile role fetch error:", meErr);
        setUsers([]);
        return;
      }

      if ((me?.role || "").toLowerCase() !== "admin") {
        console.warn("Not admin. Blocking AdminUsers table.");
        setUsers([]);
        return;
      }

      // ✅ keep this list query light
      const { data, error } = await supabase
        .from("profiles")
        .select(
          "id, first_name, last_name, email, phone, role, premium_expires_at, created_at"
        )
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Fetch profiles error:", error);
        setUsers([]);
        return;
      }

      setUsers((data as ProfileRowLite[]) || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchUsers();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rf = roleFilter.toLowerCase();
    const pf = premiumFilter.toLowerCase();

    return users.filter((u) => {
      const matchesSearch = !q
        ? true
        : `${displayName(u)} ${u.email || ""} ${u.phone || ""} ${u.id}`
            .toLowerCase()
            .includes(q);

      const matchesRole =
        rf === "all" ? true : (u.role || "").toLowerCase() === rf;

      const premiumActive = isPremiumActive(u.premium_expires_at);
      const hasPremium = !!u.premium_expires_at;

      const matchesPremium =
        pf === "all"
          ? true
          : pf === "active"
          ? premiumActive
          : pf === "expired"
          ? hasPremium && !premiumActive
          : pf === "none"
          ? !hasPremium
          : true;

      return matchesSearch && matchesRole && matchesPremium;
    });
  }, [users, search, roleFilter, premiumFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, roleFilter, premiumFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const showingText = useMemo(() => {
    if (loading) return "Loading...";
    if (filtered.length === 0) return "Showing 0";
    const start = (page - 1) * PAGE_SIZE + 1;
    const end = Math.min(page * PAGE_SIZE, filtered.length);
    return `Showing ${start}-${end} of ${filtered.length}`;
  }, [loading, filtered.length, page]);

  // ✅ fetch full profile when viewing
  const openDetails = async (row: ProfileRowLite) => {
    setSelectedLite(row);
    setSelectedFull(null);
    openModal();

    setDetailsLoading(true);
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", row.id)
        .single();

      if (error) {
        console.error("Fetch full profile error:", error);
        setSelectedFull(null);
        return;
      }

      setSelectedFull(data as ProfileRowFull);
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleClose = () => {
    closeModal();
    setSelectedLite(null);
    setSelectedFull(null);
    setDetailsLoading(false);
  };

  const premiumExpires =
    (selectedFull?.premium_expires_at ??
      selectedLite?.premium_expires_at ??
      null) as string | null;

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white px-4 pb-3 pt-4 dark:border-gray-800 dark:bg-white/[0.03] sm:px-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              Users
            </h3>
            <p className="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">
              All registered users (from profiles)
            </p>
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, phone, id..."
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 sm:w-[280px]"
            />

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 sm:w-[170px]"
            >
              <option value="all">All roles</option>
              <option value="user">Users</option>
              <option value="admin">Admins</option>
            </select>

            <select
              value={premiumFilter}
              onChange={(e) => setPremiumFilter(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 sm:w-[180px]"
            >
              <option value="all">All premium</option>
              <option value="active">Premium active</option>
              <option value="expired">Premium expired</option>
              <option value="none">No premium</option>
            </select>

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
            <TableHeader className="border-y border-gray-100 dark:border-gray-800">
              <TableRow>
                <TableCell
                  isHeader
                  className="py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400"
                >
                  User
                </TableCell>
                <TableCell
                  isHeader
                  className="py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400"
                >
                  Email
                </TableCell>
                <TableCell
                  isHeader
                  className="py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400"
                >
                  Phone
                </TableCell>
                <TableCell
                  isHeader
                  className="py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400"
                >
                  Role
                </TableCell>
                <TableCell
                  isHeader
                  className="py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400"
                >
                  Premium
                </TableCell>
                <TableCell
                  isHeader
                  className="py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400"
                >
                  Joined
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
                  <TableCell
                    colSpan={7}
                    className="py-6 text-center text-gray-400"
                  >
                    Loading users...
                  </TableCell>
                </TableRow>
              ) : pageItems.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-6 text-center text-gray-400"
                  >
                    No users found
                  </TableCell>
                </TableRow>
              ) : (
                pageItems.map((u) => {
                  const name = displayName(u);
                  const initial = name.charAt(0).toUpperCase() || "U";
                  const premiumActive = isPremiumActive(u.premium_expires_at);

                  return (
                    <TableRow key={u.id}>
                      <TableCell className="py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-[44px] w-[44px] items-center justify-center overflow-hidden rounded-md bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200">
                            <span className="text-lg font-semibold">
                              {initial}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-theme-sm font-medium text-gray-800 dark:text-white/90">
                              {name}
                            </p>
                            <p className="truncate text-theme-xs text-gray-500 dark:text-gray-400">
                              {u.id}
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="py-3 text-theme-sm text-gray-500 dark:text-gray-400">
                        {safeText(u.email)}
                      </TableCell>

                      <TableCell className="py-3 text-theme-sm text-gray-500 dark:text-gray-400">
                        {safeText(u.phone)}
                      </TableCell>

                      <TableCell className="py-3">
                        <Badge size="sm" color={roleColor(u.role || "user")}>
                          {u.role || "user"}
                        </Badge>
                      </TableCell>

                      <TableCell className="py-3">
                        <Badge
                          size="sm"
                          color={premiumActive ? "success" : "warning"}
                        >
                          {!u.premium_expires_at
                            ? "None"
                            : premiumActive
                            ? "Active"
                            : "Expired"}
                        </Badge>
                      </TableCell>

                      <TableCell className="py-3 text-theme-sm text-gray-500 dark:text-gray-400">
                        {u.created_at
                          ? new Date(u.created_at).toLocaleDateString()
                          : "—"}
                      </TableCell>

                      <TableCell className="py-3">
                        <Button size="sm" onClick={() => void openDetails(u)}>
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

      {/* ✅ FIXED: scrollable + responsive modal */}
      <Modal isOpen={isOpen} onClose={handleClose} className="m-4 max-w-[820px]">
        {selectedLite && (
          <div className="relative w-full max-h-[85vh] overflow-hidden rounded-3xl bg-white dark:bg-gray-900">
            {/* Header */}
            <div className="px-4 pt-4 lg:px-10 lg:pt-10">
              <h3 className="text-xl font-semibold text-gray-800 dark:text-white">
                User Details
              </h3>
            </div>

            {/* Scrollable content */}
            <div className="overflow-y-auto px-4 pb-4 pt-4 lg:px-10 lg:pb-10">
              {/* Premium status block */}
              <div className="mb-5 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800">
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                  Premium status
                </p>
                <p className="mt-1 text-sm font-medium text-gray-800 dark:text-gray-200">
                  {premiumExpires
                    ? isPremiumActive(premiumExpires)
                      ? `Active (expires ${new Date(
                          premiumExpires
                        ).toLocaleString()})`
                      : `Expired (expired ${new Date(
                          premiumExpires
                        ).toLocaleString()})`
                    : "No premium"}
                </p>
              </div>

              {/* Full profile */}
              {detailsLoading ? (
                <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
                  Loading full profile...
                </div>
              ) : selectedFull ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {Object.entries(selectedFull).map(([key, value]) => (
                    <div key={key}>
                      <p className="text-xs capitalize text-gray-500">
                        {prettyKey(key)}
                      </p>
                      <p className="whitespace-pre-wrap text-sm font-medium text-gray-800 dark:text-gray-200">
                        {formatValue(value)}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                  Could not load full profile.
                </div>
              )}

              {/* Footer (stays visible after scroll) */}
              <div className="mt-6 flex justify-end border-t border-gray-200 pt-4 dark:border-gray-800">
                <Button variant="outline" onClick={handleClose}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
