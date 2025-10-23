import { ShareHandler } from "./share-handler";

export default async function SharedChatPage({
  params,
}: {
  params: Promise<{ shareToken: string }>;
}) {
  const { shareToken } = await params;
  return <ShareHandler shareToken={shareToken} />;
}
