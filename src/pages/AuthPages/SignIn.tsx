import PageMeta from "../../components/common/PageMeta";
import AuthLayout from "./AuthPageLayout";
import SignInForm from "../../components/auth/SignInForm";

export default function SignIn() {
  return (
    <>
      <PageMeta
        title="Sign In | Jidde Procurement"
        description="Sign in to your Jidde Procurement account to manage procurement requests, orders, and deliveries."
      />
      <AuthLayout>
        <SignInForm />
      </AuthLayout>
    </>
  );
}
