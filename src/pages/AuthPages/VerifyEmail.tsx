import { useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { Link } from "react-router";

export default function VerifyEmail() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleResend = async () => {
    setLoading(true);
    setMessage(null);
    setError(null);

    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user?.email) {
        setError("No email found for this account.");
        return;
      }

      const { error } = await supabase.auth.resend({
        type: "signup",
        email: user.email,
      });

      if (error) throw error;

      setMessage("A new verification link has been sent to your email.");
    } catch (err: any) {
      setError(err.message || "Failed to resend verification email.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-6 text-center bg-gray-50 dark:bg-gray-900">
      <div className="max-w-md p-8 bg-white rounded-xl shadow-theme-sm dark:bg-gray-800">
        <h1 className="mb-3 text-2xl font-semibold text-gray-800 dark:text-white">
          Verify Your Email
        </h1>
        <p className="mb-6 text-gray-600 dark:text-gray-400">
          We’ve sent a verification link to your email address. Please verify your
          account before accessing your dashboard.
        </p>

        {message && <p className="mb-4 text-sm text-green-600">{message}</p>}
        {error && <p className="mb-4 text-sm text-error-500">{error}</p>}

        <button
          onClick={handleResend}
          disabled={loading}
          className="w-full px-4 py-3 text-sm font-medium text-white transition rounded-lg bg-brand-500 shadow-theme-xs hover:bg-brand-600 disabled:opacity-50"
        >
          {loading ? "Sending..." : "Resend Verification Email"}
        </button>

        <div className="mt-6">
          <Link
            to="/signin"
            className="text-sm font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400"
          >
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
