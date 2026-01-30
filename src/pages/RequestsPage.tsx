import PageBreadcrumb from "../components/common/PageBreadCrumb";
import PageMeta from "../components/common/PageMeta";
import RequestsDashboard from "../components/dashboard/RequestsDashboard";

export default function RequestsPage() {
  return (
    <div>
      <PageMeta
        title="Procurement Requests | TailAdmin - Next.js Admin Dashboard"
        description="View and manage all procurement requests in your dashboard."
      />

      <PageBreadcrumb pageTitle="blank-2" />

      <div className="min-h-screen rounded-2xl border border-gray-200 bg-white px-5 py-7 dark:border-gray-800 dark:bg-white/[0.03] xl:px-10 xl:py-12">
        <div className="mx-auto w-full max-w-[1200px]">
          <h3 className="mb-6 font-semibold text-gray-800 text-theme-xl dark:text-white/90 sm:text-2xl">
            Procurement Requests Dashboard
          </h3>

          {/* Dashboard Table */}
          <RequestsDashboard />
        </div>
      </div>
    </div>
  );
}
