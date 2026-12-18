"use client";

import { ProfileTick, User } from "reicon-react";
import { Button } from "@/components/ui/button";
import { setMe, useMe } from "@/hooks/use-me";

export function MeButton({ id }: { id: string }) {
  const me = useMe();
  const on = me === id;
  return (
    <Button
      variant={on ? "default" : "outline"}
      size="sm"
      onClick={() => setMe(on ? null : id)}
      aria-pressed={on}
    >
      {on ? (
        <ProfileTick size={15} aria-hidden />
      ) : (
        <User size={15} aria-hidden />
      )}
      {on ? "This is you" : "This is me"}
    </Button>
  );
}
