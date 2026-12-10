import { redirect } from "next/navigation";
import { isAuthenticated } from "@/lib/session";

export default async function IndexPage() {
  redirect((await isAuthenticated()) ? "/dashboard" : "/login");
}
