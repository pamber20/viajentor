import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { getClientFullProfile } from "@/server/travel/client-profile";
import { ClientProfileClient } from "@/components/contacts/client-profile-client";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function ContactProfilePage({ params }: Props) {
  const session = await requireSession();
  const { id } = await params;

  const profile = await getClientFullProfile(session.organizationId, id);
  if (!profile) {
    notFound();
  }

  return <ClientProfileClient initialProfile={profile} />;
}
