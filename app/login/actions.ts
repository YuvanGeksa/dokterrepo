"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({ email: z.email(), password: z.string().min(8).max(72), intent: z.enum(["in", "up"]) });

export async function authenticate(_: string, form: FormData): Promise<string> {
  const p = schema.safeParse(Object.fromEntries(form));
  if (!p.success) return "Isi email yang valid dan password minimal 8 karakter.";
  const { email, password, intent } = p.data;
  try {
    const { auth } = await createSupabaseServerClient();
    const { data, error } = intent === "up" ? await auth.signUp({ email, password }) : await auth.signInWithPassword({ email, password });
    if (error) return error.message;
    if (!data.session) return "Cek email untuk konfirmasi akun, lalu masuk.";
  } catch { return "Autentikasi gagal. Periksa konfigurasi Supabase."; }
  redirect("/dashboard");
}
