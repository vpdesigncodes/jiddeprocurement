import React, { useState } from "react";
import { supabase } from "../../lib/supabaseClient"; // adjust path if needed

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);

  const handleSendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);

    try {
      const redirectTo = import.meta.env.VITE_APP_RESET_PASSWORD_URL;

      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });

      if (error) {
        alert("Error sending password reset email: " + error.message);
      } else {
        alert("Password reset email sent! Check your inbox.");
        setEmail(""); // clear the input
      }
    } catch (err: any) {
      alert("Unexpected error: " + (err.message ?? err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-md mx-auto p-6">
      <h2 className="text-xl font-semibold mb-4">Forgot Password</h2>
      <form onSubmit={handleSendReset} className="space-y-4">
        <input
          type="email"
          placeholder="Enter your email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="w-full px-3 py-2 border rounded-md"
        />
        <button
          type="submit"
          disabled={sending}
          className="w-full py-2 bg-blue-600 text-white rounded-md"
        >
          {sending ? "Sending..." : "Send Reset Link"}
        </button>
      </form>
    </div>
  );
}
