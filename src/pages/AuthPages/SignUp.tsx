import PageMeta from "../../components/common/PageMeta";
import AuthLayout from "./AuthPageLayout";
import SignUpForm from "../../components/auth/SignUpForm";

export default function SignUp() {
  return (
    <>
      <PageMeta
        title="Create an Account | Jidde Procurement"
        description="Create a Jidde Procurement account to submit procurement requests, track orders, and manage deliveries with ease."
      />
      <AuthLayout>
        <SignUpForm />
      </AuthLayout>
    </>
  );
}
