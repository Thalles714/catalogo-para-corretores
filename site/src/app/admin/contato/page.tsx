import { AdminAccessDenied } from "@/components/admin/admin-access-denied";
import { AdminPageInfo } from "@/components/admin/admin-shell";
import { ContactSettingsForm } from "@/components/admin/contact-settings-form";
import { requireAdmin } from "@/lib/auth";
import { getCompanyContact } from "@/lib/contact/company-contact";
import { createClient } from "@/lib/supabase/server";

export default async function AdminContactPage() {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return <AdminAccessDenied />;
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("contact_settings")
    .select("whatsapp_digits, updated_at")
    .eq("singleton", true)
    .maybeSingle();

  const company = await getCompanyContact();
  const digits = data?.whatsapp_digits ?? company.whatsappDigits ?? "";

  return (
    <>
      <AdminPageInfo
        title="Contato padrão"
        description="Defina o WhatsApp da empresa usado pelos anúncios sem número próprio."
      />
      <div className="space-y-4">
        <p className="max-w-2xl text-sm text-ink-muted">
          Anúncios com WhatsApp próprio continuam com o número escolhido neles.
          Remover o número próprio de um anúncio faz ele voltar a usar este contato.
        </p>
        <ContactSettingsForm
          initialDigits={digits}
          initialDisplay={company.whatsappDisplay}
        />
      </div>
    </>
  );
}
