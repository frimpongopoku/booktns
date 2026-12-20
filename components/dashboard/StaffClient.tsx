"use client";

import { useOpenOnParam } from "@/hooks/useOpenOnParam";
import { useState } from "react";
import { apiBrowser, ApiError } from "@/lib/api-client";
import type { Staff, StaffRole } from "@/types";
import Topbar from "@/components/dashboard/Topbar";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { Plus, X, Pencil, UserX, CalendarX, Trash2 } from "lucide-react";

const ROLE_LABELS: Record<StaffRole, string> = {
  Owner: "Owner",
  Management: "Management",
  Service: "Service",
};

const ROLE_DOT_COLORS: Record<StaffRole, string> = {
  Owner: "var(--ac)",
  Management: "#6366F1",
  Service: "var(--green)",
};

function RoleChip({ role }: { role: StaffRole }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium"
      style={{ background: "var(--bg3)", color: "var(--tx2)", border: "1px solid var(--bds)", borderRadius: "6px" }}
    >
      <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: ROLE_DOT_COLORS[role] }} />
      {ROLE_LABELS[role]}
    </span>
  );
}

function StatusChip({ active }: { active: boolean }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium"
      style={{ background: "var(--bg3)", color: active ? "var(--green)" : "var(--tx3)", border: "1px solid var(--bds)", borderRadius: "6px" }}
    >
      <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: active ? "var(--green)" : "var(--tx3)" }} />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

interface StaffModalProps {
  staff?: Staff;
  onClose: () => void;
  onSaved: (s: Staff) => void;
}

function StaffModal({ staff, onClose, onSaved }: StaffModalProps) {
  const [name, setName] = useState(staff?.name ?? "");
  const [email, setEmail] = useState(staff?.email ?? "");
  const [phone, setPhone] = useState(staff?.phone ?? "");
  const [role, setRole] = useState<StaffRole>(staff?.role ?? "Service");
  const [roleDetail, setRoleDetail] = useState(staff?.roleDetail ?? "");
  const [bookable, setBookable] = useState(staff?.bookable ?? true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isExiting, setIsExiting] = useState(false);
  const close = () => { setIsExiting(true); setTimeout(onClose, 210); };

  const handleSubmit = async () => {
    if (!name.trim() || !email.trim()) return;
    setLoading(true);
    setError(null);

    const body = {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim() || undefined,
      role,
      roleDetail: roleDetail.trim() || undefined,
      bookable,
    };

    try {
      const { staff: saved } = await apiBrowser<{ staff: Staff }>(
        staff ? `/staff/${staff.id}` : "/staff",
        { method: staff ? "PATCH" : "POST", body },
      );
      onSaved(saved);
      close();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't reach the server. Check your connection and try again.");
      setLoading(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${isExiting ? "anim-fade-out" : "anim-fade-in"}`}
      style={{ background: "rgba(0,0,0,0.4)" }}
    >
      <div
        className={`w-full max-w-md rounded-[var(--rl)] overflow-hidden ${isExiting ? "anim-scale-out" : "anim-scale-in"}`}
        style={{ background: "var(--bg)", boxShadow: "var(--shadow-lg)" }}
      >
        <div
          className="flex items-center justify-between px-5 py-4"
          style={{ borderBottom: "1px solid var(--bd)" }}
        >
          <h2 className="text-base font-semibold" style={{ color: "var(--tx)" }}>
            {staff ? "Edit Staff Member" : "Add Staff Member"}
          </h2>
          <button onClick={close} className="p-1.5 rounded-full hover:bg-[var(--bg3)] transition-colors" style={{ color: "var(--tx3)" }}>
            <X size={16} />
          </button>
        </div>
        <div className="p-5 flex flex-col gap-4">
          {error && (
            <div className="px-3 py-2 rounded-[var(--r)] text-sm" style={{ background: "rgba(185,28,28,0.08)", color: "#B91C1C" }}>
              {error}
            </div>
          )}
          <Input label="Full name" placeholder="e.g. Akosua Boateng" value={name} onChange={(e) => setName(e.target.value)} />
          <Input
            label="Email"
            type="email"
            placeholder="akosua@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            hint="Becomes their Google Sign-In login — they must sign in with this exact address"
          />
          <Input label="Phone number (optional)" type="tel" placeholder="+233 24 000 0000" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium" style={{ color: "var(--tx2)" }}>Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as StaffRole)}
              className="px-3 py-2 rounded-[var(--r)] text-sm focus:outline-none focus:ring-1 focus:ring-[var(--ac)]"
              style={{ background: "var(--bg2)", color: "var(--tx)", border: "1px solid var(--bd)" }}
            >
              <option value="Owner">Owner</option>
              <option value="Management">Management</option>
              <option value="Service">Service</option>
            </select>
          </div>
          {role === "Service" && (
            <Input
              label="Speciality (optional)"
              placeholder="e.g. Hair, Nails"
              value={roleDetail}
              onChange={(e) => setRoleDetail(e.target.value)}
            />
          )}
          <div className="flex items-center justify-between p-3 rounded-[var(--r)]" style={{ background: "var(--bg2)" }}>
            <div className="flex items-center gap-2">
              <CalendarX size={16} style={{ color: bookable ? "var(--tx3)" : "var(--amber)" }} />
              <div>
                <p className="text-sm font-medium" style={{ color: "var(--tx)" }}>Bookable by customers</p>
                <p className="text-xs" style={{ color: "var(--tx3)" }}>
                  Shows up as a staff choice during guest booking — turn off for someone who still works here but shouldn&apos;t be picked directly (an assistant, prep-only role).
                </p>
              </div>
            </div>
            <button
              onClick={() => setBookable((v) => !v)}
              className="w-10 h-6 rounded-full transition-colors relative flex-shrink-0"
              style={{ background: bookable ? "var(--green)" : "var(--bg3)" }}
            >
              <span
                className="absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-transform"
                style={{ left: bookable ? "calc(100% - 18px)" : "2px" }}
              />
            </button>
          </div>
        </div>
        <div
          className="flex gap-3 px-5 py-4"
          style={{ borderTop: "1px solid var(--bd)" }}
        >
          <Button variant="secondary" onClick={close} className="flex-1">Cancel</Button>
          <Button loading={loading} onClick={handleSubmit} className="flex-1" disabled={!name.trim() || !email.trim()}>
            {staff ? "Save Changes" : "Add Staff"}
          </Button>
        </div>
      </div>
    </div>
  );
}

interface StaffClientProps {
  initialStaff: Staff[];
}

export default function StaffClient({ initialStaff }: StaffClientProps) {
  const [staffList, setStaffList] = useState<Staff[]>(initialStaff);
  const [editingStaff, setEditingStaff] = useState<Staff | undefined>();
  const [showModal, setShowModal] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deactivating, setDeactivating] = useState<Staff | null>(null);
  const [deleting, setDeleting] = useState<Staff | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  useOpenOnParam("new", () => { setEditingStaff(undefined); setShowModal(true); });

  const handleSaved = (s: Staff) => {
    setStaffList((prev) => {
      const idx = prev.findIndex((x) => x.id === s.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = s;
        return next;
      }
      return [...prev, s];
    });
  };

  const handleDeactivate = async (member: Staff) => {
    setBusyId(member.id);
    try {
      await apiBrowser(`/staff/${member.id}`, { method: "DELETE" });
      setStaffList((prev) => prev.map((s) => (s.id === member.id ? { ...s, active: false } : s)));
    } catch {
      // Silent — a failed deactivate just leaves the row as it was.
    } finally {
      setBusyId(null);
      setDeactivating(null);
    }
  };

  const handleDelete = async (member: Staff) => {
    setBusyId(member.id);
    setDeleteError(null);
    try {
      await apiBrowser(`/staff/${member.id}?force=true`, { method: "DELETE" });
      setStaffList((prev) => prev.filter((s) => s.id !== member.id));
      setDeleting(null);
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.message : `Couldn't remove ${member.name}. Please try again.`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <Topbar
        title="Staff"
        subtitle={`${staffList.filter((s) => s.active).length} active members`}
        actions={
          <Button size="sm" onClick={() => { setEditingStaff(undefined); setShowModal(true); }}>
            <Plus size={14} />
            Add Staff
          </Button>
        }
      />

      {deleteError && (
        <div className="px-3 py-2 rounded-[var(--r)] text-sm mb-4" style={{ background: "rgba(185,28,28,0.08)", color: "#B91C1C" }}>
          {deleteError}
        </div>
      )}

      <div
        className="rounded-[var(--rl)] overflow-hidden"
        style={{ border: "1px solid var(--bds)" }}
      >
        {/* Header */}
        <div
          className="hidden md:grid grid-cols-[2fr_1fr_1.5fr_1fr_auto] gap-4 px-5 py-2.5 text-xs font-semibold uppercase tracking-wide"
          style={{ background: "var(--bg2)", color: "var(--tx3)" }}
        >
          <span>Name</span>
          <span>Role</span>
          <span>Email</span>
          <span>Status</span>
          <span></span>
        </div>

        <div className="flex flex-col gap-0.5 p-2" style={{ background: "var(--bg)" }}>
          {staffList.map((member) => (
            <div
              key={member.id}
              className="grid md:grid-cols-[2fr_1fr_1.5fr_1fr_auto] gap-3 md:gap-4 px-3 py-3.5 rounded-lg hover:bg-[var(--bg2)] transition-colors items-center"
            >
              {/* Name */}
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold text-white flex-shrink-0"
                  style={{ background: "var(--ac)" }}
                >
                  {member.name[0]}
                </div>
                <div>
                  <p className="text-sm font-medium" style={{ color: "var(--tx)" }}>
                    {member.name}
                  </p>
                  {member.roleDetail && (
                    <p className="text-xs" style={{ color: "var(--tx3)" }}>
                      {member.roleDetail}
                    </p>
                  )}
                </div>
              </div>

              {/* Role */}
              <RoleChip role={member.role} />

              {/* Email */}
              <p className="text-sm" style={{ color: "var(--tx2)" }}>
                {member.email}
              </p>

              {/* Status */}
              <StatusChip active={member.active} />

              {/* Actions */}
              <div className="flex items-center gap-1 justify-end">
                <button
                  onClick={() => { setEditingStaff(member); setShowModal(true); }}
                  className="p-1.5 rounded-[var(--r)] hover:bg-[var(--bg3)] transition-colors"
                  style={{ color: "var(--tx3)" }}
                  aria-label={`Edit ${member.name}`}
                >
                  <Pencil size={13} />
                </button>
                {member.active && (
                  <button
                    onClick={() => setDeactivating(member)}
                    disabled={busyId === member.id}
                    className="p-1.5 rounded-[var(--r)] hover:bg-[var(--bg3)] transition-colors disabled:opacity-50"
                    style={{ color: "var(--tx3)" }}
                    aria-label={`Deactivate ${member.name}`}
                  >
                    <UserX size={13} />
                  </button>
                )}
                <button
                  onClick={() => setDeleting(member)}
                  disabled={busyId === member.id}
                  className="p-1.5 rounded-[var(--r)] hover:bg-[var(--bg3)] transition-colors disabled:opacity-50"
                  style={{ color: "var(--tx3)" }}
                  aria-label={`Delete ${member.name}`}
                  title="Delete permanently"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {showModal && (
        <StaffModal
          staff={editingStaff}
          onClose={() => setShowModal(false)}
          onSaved={handleSaved}
        />
      )}

      {deactivating && (
        <ConfirmDialog
          title="Deactivate staff member"
          message={`Deactivate ${deactivating.name}? They'll no longer be able to sign in.`}
          confirmLabel="Deactivate"
          danger
          onConfirm={() => handleDeactivate(deactivating)}
          onCancel={() => setDeactivating(null)}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete staff member"
          message={`Permanently delete ${deleting.name}? This can't be undone — unlike deactivating, they're removed entirely. Past bookings they were assigned to are kept, but will no longer show their name.`}
          confirmLabel="Delete permanently"
          danger
          onConfirm={() => handleDelete(deleting)}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
