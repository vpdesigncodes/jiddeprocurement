export default function SidebarWidget() {
  return (
    <div
      className={`
        mx-auto mb-10 w-full max-w-60 rounded-2xl bg-gray-50 px-4 py-5 text-center dark:bg-white/[0.03]`}
    >
      <h3 className="mb-2 font-semibold text-gray-900 dark:text-white">
        Merchant Mode
      </h3>
      <p className="mb-4 text-gray-500 text-theme-sm dark:text-gray-400">
        Built for merchants to manage sourcing, orders, and logistics seamlessly.
        <br />
        <span className="font-medium text-gray-700 dark:text-gray-300">
          B2B features coming soon.
        </span>
      </p>
      <a
        href="#"
        className="flex items-center justify-center p-3 font-medium text-white rounded-lg bg-brand-500 text-theme-sm hover:bg-brand-600"
      >
        Explore Features
      </a>
    </div>
  );
}
