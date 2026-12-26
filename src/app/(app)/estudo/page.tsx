import { redirect } from "next/navigation";

// A antiga página Estudo virou a trilha gamificada "Aprender".
export default function EstudoPage() {
  redirect("/aprender");
}
