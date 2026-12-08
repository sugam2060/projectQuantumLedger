import { PageHeader } from "@/components/shared/PageHeader";
import { getAppContext } from "@/lib/auth/context";

export async function Greeting() {
  const { me } = await getAppContext();
  return <PageHeader title={`Welcome, ${me.user.name.split(" ")[0] ?? me.user.name}`} description="Your business at a glance. Sales and inventory reports will appear here as they ship." />;
}
