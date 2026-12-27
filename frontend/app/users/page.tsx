"use client";

import { useCallback, useEffect, useState } from "react";

import SignedIn from "@/components/SignedIn";
import { getUsers, updateUserRole, updateUserStatus } from "@/lib/api";
import { User, UserRole } from "@/lib/types";

function Users({ currentUser }: { currentUser: User }) {
  const [users, setUsers] = useState<User[] | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setUsers(await getUsers());
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => void load(), [load]);

  const save = async (id: number, change: () => Promise<User>) => {
    setSavingId(id);
    setError(null);
    try {
      const updated = await change();
      setUsers((current) => current?.map((user) => (user.id === id ? updated : user)) ?? null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <>
      {error ? (
        <div role="alert" className="notice-error mb-4 flex flex-wrap items-center gap-3">
          {error}
          {!users ? (
            <button type="button" onClick={() => void load()} className="btn h-8">
              Try again
            </button>
          ) : null}
        </div>
      ) : null}

      <ul className="card divide-y divide-line">
        {!users ? (
          <li className="p-12 text-center text-muted">{error ? "No users to show." : "Loading users..."}</li>
        ) : (
          users.map((user) => {
            const isSelf = user.id === currentUser.id;
            const isActive = user.status === "active";
            return (
              <li key={user.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
                <div className={`min-w-0 flex-1 basis-56 ${isActive ? "" : "opacity-60"}`}>
                  <p className="truncate font-medium">
                    {user.name}
                    {isActive ? "" : " (deactivated)"}
                  </p>
                  <p className="truncate text-muted">{user.email}</p>
                </div>
                {isSelf ? (
                  <p className="text-muted">You, {user.role}</p>
                ) : (
                  <div className="flex gap-2">
                    <select
                      value={user.role}
                      disabled={savingId === user.id}
                      aria-label={`Role for ${user.name}`}
                      onChange={(event) =>
                        void save(user.id, () => updateUserRole(user.id, event.target.value as UserRole))
                      }
                      className="field w-28"
                    >
                      <option value="viewer">Viewer</option>
                      <option value="analyst">Analyst</option>
                      <option value="admin">Admin</option>
                    </select>
                    <button
                      type="button"
                      disabled={savingId === user.id}
                      onClick={() =>
                        void save(user.id, () => updateUserStatus(user.id, isActive ? "inactive" : "active"))
                      }
                      className="btn w-28"
                    >
                      {isActive ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                )}
              </li>
            );
          })
        )}
      </ul>
    </>
  );
}

export default function UsersPage() {
  return (
    <SignedIn>
      {(user) => (
        <>
          <h1 className="text-2xl font-semibold tracking-tight">Users</h1>
          <p className="mb-5 mt-1 text-muted">
            {user.role === "admin"
              ? "Changes apply the next time that person loads something."
              : "Only admins can manage users."}
          </p>
          {user.role === "admin" ? <Users currentUser={user} /> : null}
        </>
      )}
    </SignedIn>
  );
}
