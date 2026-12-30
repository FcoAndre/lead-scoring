import { redirect } from "next/navigation";
import { requireModule } from "@/lib/access";

export const instant = false;

export default async function PainelRedirect() {
  await requireModule("queue");
  redirect("/queue");
}
