import { redirect } from "next/navigation";

/** Clients were replaced by the Party Master (debtors & creditors). Old links land there. */
export default function Page() {
  redirect("/masters/parties");
}
