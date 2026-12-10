import { redirect } from "next/navigation";
import LoginForm from "@/components/login-form";
import { isAuthenticated } from "@/lib/session";

export default async function LoginPage() {
  if (await isAuthenticated()) redirect("/dashboard");
  return <LoginForm />;
}
