"use client";

import type { Note, Talk } from "@pipeline/talk";
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { notify } from "@/components/site/notice";
import { ApiError, call } from "@/features/claim/client";
import { useSessionId } from "@/hooks/use-session";
import { syncSession } from "@/lib/store";

const key = (repo: string) => ["talk", repo.toLowerCase()];

/** What is said about a project: as the page was drawn, and for someone signed in, with what they did themselves. */
export function useTalk(repo: string, first: Talk): Talk {
  const session = useSessionId();
  const { data } = useQuery({
    queryKey: key(repo),
    queryFn: () => call<Talk>(`/api/talk?repo=${encodeURIComponent(repo)}`),
    initialData: first,
    initialDataUpdatedAt: 0,
    staleTime: 30_000,
    enabled: !!session,
  });
  return data;
}
/** Puts the API's answer in its place. */
export function useHeard(repo: string) {
  const client = useQueryClient();
  return (talk: Talk) => client.setQueryData(key(repo), talk);
}

/** GitHub, then back to this page. */
export const connect = () =>
  location.assign(
    `/api/auth/start?mode=signin&to=${encodeURIComponent(location.pathname)}`,
  );
export const askToConnect = (what: string) =>
  notify({
    id: "connect",
    tone: "ask",
    title: `Connect your GitHub to ${what}`,
    text: "It takes a few seconds and brings you back here.",
    action: { label: "Connect", run: connect },
  });

const send = (repo: string, on: boolean, note: Note | null) =>
  call<Talk>("/api/cheer", {
    method: "POST",
    body: JSON.stringify({ repo, on, note }),
  });
const failed = (e: Error) => {
  if (e instanceof ApiError && e.status === 401) {
    syncSession();
    return askToConnect("cheer");
  }
  notify({ id: "cheer", tone: "error", title: "Not saved", text: e.message });
};

/** Cheer a project, say why, or take it back. It shows at once, and goes back if it couldn't be saved. */
export function useCheer(repo: string) {
  const client = useQueryClient();
  return useMutation({
    // one after the other, so the last press is the one that counts
    scope: { id: `cheer ${repo}` },
    mutationFn: ({ on, note }: { on: boolean; note: Note | null }) =>
      send(repo, on, note),
    onMutate: async ({ on, note }) => {
      await client.cancelQueries({ queryKey: key(repo) });
      const was = client.getQueryData<Talk>(key(repo));
      if (was) {
        const you = was.you ?? {
          id: "",
          cheered: false,
          note: null,
          crew: false,
          maker: false,
        };
        client.setQueryData<Talk>(key(repo), {
          ...was,
          cheers: was.cheers + Number(on) - Number(you.cheered),
          you: { ...you, cheered: on, note },
        });
      }
      return was;
    },
    onError: (e, _, was) => {
      client.setQueryData(key(repo), was);
      failed(e);
    },
    onSuccess: (talk) => {
      if (
        client.isMutating({
          predicate: (m) => m.options.scope?.id === `cheer ${repo}`,
        }) === 1
      )
        client.setQueryData(key(repo), talk);
    },
  });
}

type Cheered = {
  cheered: string[] /** counts the API gave since the page was drawn */;
  now?: Record<string, number>;
};
const cheeredQuery = queryOptions({
  queryKey: ["cheered"],
  queryFn: () => call<Cheered>("/api/talk"),
  staleTime: 30_000,
  retry: false,
});
/** The gallery's hearts: which are yours, for all of them in one question. */
export function useTileCheer(repo: string, count: number) {
  const client = useQueryClient();
  const session = useSessionId();
  const { data } = useQuery({ ...cheeredQuery, enabled: !!session });
  const id = repo.toLowerCase();
  const on = !!data?.cheered.includes(id);
  const total = data?.now?.[id] ?? count;
  const put = (on: boolean, n: number) =>
    client.setQueryData<Cheered>(cheeredQuery.queryKey, (d) => ({
      cheered: [
        ...(d?.cheered ?? []).filter((r) => r !== id),
        ...(on ? [id] : []),
      ],
      now: { ...d?.now, [id]: n },
    }));
  const { mutate } = useMutation({
    scope: { id: `cheer ${repo}` },
    mutationFn: (next: boolean) => send(repo, next, null),
    onMutate: (next) => {
      put(next, Math.max(0, total + (next ? 1 : -1)));
      return { on, total };
    },
    onError: (e, _, was) => {
      if (was) put(was.on, was.total);
      failed(e);
    },
    onSuccess: (talk) => put(!!talk.you?.cheered, talk.cheers),
  });
  return { on, total, mutate, session };
}
