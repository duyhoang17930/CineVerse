import { useState, type FormEvent } from 'react'
import {
  createAdminCinemaVenue,
  listAdminCinemaCities,
  listAdminCinemaFacilities,
  updateAdminCinemaVenue,
  type AdminCinemaVenueInput,
  type AdminCinemaVenueManage,
} from '../../../api/admin-cinema'
import { Drawer, ErrorNotice, Field, FormGrid, Notice, inputClass, useAdminMutation, useAdminResource } from '../ui'
import { slugify, statusLabel } from './shared'

type Contact = { kind: 'phone' | 'website' | 'map'; label: string; value: string }

const contactKinds: Array<{ value: Contact['kind']; label: string }> = [
  { value: 'phone', label: 'Điện thoại' },
  { value: 'website', label: 'Website' },
  { value: 'map', label: 'Bản đồ' },
]

export function VenueFormDrawer({
  venue,
  onClose,
  onSaved,
}: {
  venue: AdminCinemaVenueManage | null
  onClose: () => void
  onSaved: (venueId: string) => void
}) {
  const cities = useAdminResource(() => listAdminCinemaCities({ limit: 100 }), [], 'Không tải được thành phố.')
  const facilities = useAdminResource(() => listAdminCinemaFacilities(), [], 'Không tải được tiện ích.')
  const [cityId, setCityId] = useState(venue?.cityId ?? '')
  const [name, setName] = useState(venue?.name ?? '')
  const [slug, setSlug] = useState(venue?.slug ?? '')
  const [slugTouched, setSlugTouched] = useState(Boolean(venue))
  const [address, setAddress] = useState(venue?.address ?? '')
  const [phone, setPhone] = useState(venue?.phone ?? '')
  const [websiteUrl, setWebsiteUrl] = useState(venue?.websiteUrl ?? '')
  const [contacts, setContacts] = useState<Contact[]>(venue?.contacts ?? [])
  const [selectedFacilities, setSelectedFacilities] = useState<Array<{ slug: string; name: string }>>(
    venue?.facilities ?? [],
  )
  const [newFacility, setNewFacility] = useState('')
  const mutation = useAdminMutation()
  const published = venue?.status === 'published'

  const knownFacilities = [
    ...(facilities.data?.data ?? []),
    ...selectedFacilities.filter(
      (item) => !(facilities.data?.data ?? []).some((known) => known.slug === item.slug),
    ),
  ]

  function toggleFacility(item: { slug: string; name: string }) {
    setSelectedFacilities((current) =>
      current.some((entry) => entry.slug === item.slug)
        ? current.filter((entry) => entry.slug !== item.slug)
        : [...current, item],
    )
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const input: AdminCinemaVenueInput = {
      cityId,
      slug,
      name: name.trim(),
      address: address.trim(),
      phone: phone.trim() || null,
      websiteUrl: websiteUrl.trim() || null,
      contacts: contacts.map((contact) => ({ ...contact, label: contact.label.trim(), value: contact.value.trim() })),
      facilities: selectedFacilities,
    }
    const result = await mutation.run(() =>
      venue ? updateAdminCinemaVenue(venue.id, input, venue.updatedAt) : createAdminCinemaVenue(input),
    )
    if (result) onSaved(result.data.id)
  }

  return (
    <Drawer
      open
      width="max-w-2xl"
      title={venue ? 'Sửa thông tin rạp' : 'Thêm rạp mới'}
      description={venue ? `Trạng thái: ${statusLabel(venue.status)}` : 'Rạp mới được tạo ở trạng thái nháp.'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="admin-button admin-button-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" form="venue-form" className="admin-button admin-button-primary" disabled={mutation.pending}>
            {mutation.pending ? 'Đang lưu…' : 'Lưu'}
          </button>
        </>
      }
    >
      <form id="venue-form" className="space-y-5" onSubmit={(event) => void submit(event)}>
        {published && (
          <Notice tone="info">
            Rạp đã xuất bản: có thể sửa tên, địa chỉ, điện thoại và website. Thành phố, slug, liên hệ
            bổ sung và tiện ích đã bị khóa.
          </Notice>
        )}
        <ErrorNotice error={mutation.error ?? (cities.error || null)} />
        <FormGrid>
          <Field label="Thành phố" required>
            <select className={inputClass} required disabled={published} value={cityId} onChange={(event) => setCityId(event.target.value)}>
              <option value="">Chọn thành phố…</option>
              {(cities.data?.data ?? [])
                .filter((city) => city.status !== 'archived' || city.id === cityId)
                .map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name} ({statusLabel(city.status)})
                  </option>
                ))}
            </select>
          </Field>
          <Field label="Tên rạp" required>
            <input
              className={inputClass}
              required
              maxLength={180}
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                if (!slugTouched) setSlug(slugify(event.target.value))
              }}
            />
          </Field>
          <Field label="Slug" hint="Dùng trong đường dẫn công khai" required>
            <input
              className={inputClass}
              required
              disabled={published}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              value={slug}
              onChange={(event) => {
                setSlugTouched(true)
                setSlug(event.target.value)
              }}
            />
          </Field>
          <Field label="Điện thoại" hint="Ví dụ: 1900 2224">
            <input className={inputClass} maxLength={40} pattern="[+0-9() ./\-]+" value={phone} onChange={(event) => setPhone(event.target.value)} />
          </Field>
          <Field label="Địa chỉ" required className="sm:col-span-2">
            <input className={inputClass} required maxLength={500} value={address} onChange={(event) => setAddress(event.target.value)} />
          </Field>
          <Field label="Website" hint="Bắt đầu bằng https://" className="sm:col-span-2">
            <input className={inputClass} type="url" pattern="https://.+" maxLength={1000} value={websiteUrl} onChange={(event) => setWebsiteUrl(event.target.value)} />
          </Field>
        </FormGrid>

        <fieldset disabled={published} className="space-y-3">
          <div className="flex items-center justify-between">
            <legend className="text-xs font-extrabold text-[#3b4152]">Liên hệ bổ sung</legend>
            <button
              type="button"
              className="admin-button admin-button-secondary admin-button-sm"
              disabled={contacts.length >= 20}
              onClick={() => setContacts((items) => [...items, { kind: 'phone', label: '', value: '' }])}
            >
              + Thêm liên hệ
            </button>
          </div>
          {contacts.length === 0 && <p className="text-xs text-[#8a90a0]">Chưa có liên hệ bổ sung.</p>}
          {contacts.map((contact, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-[130px_1fr_1.4fr_auto]">
              <select
                aria-label="Loại liên hệ"
                className={inputClass}
                value={contact.kind}
                onChange={(event) =>
                  setContacts((items) => items.map((item, i) => (i === index ? { ...item, kind: event.target.value as Contact['kind'] } : item)))
                }
              >
                {contactKinds.map((kind) => <option key={kind.value} value={kind.value}>{kind.label}</option>)}
              </select>
              <input
                aria-label="Nhãn"
                placeholder="Nhãn (ví dụ: Hotline)"
                required
                maxLength={100}
                className={inputClass}
                value={contact.label}
                onChange={(event) => setContacts((items) => items.map((item, i) => (i === index ? { ...item, label: event.target.value } : item)))}
              />
              <input
                aria-label="Giá trị"
                placeholder={contact.kind === 'phone' ? '1900 1234' : 'https://…'}
                required
                maxLength={1000}
                pattern={contact.kind === 'phone' ? '[+0-9() ./\\-]+' : 'https://.+'}
                className={inputClass}
                value={contact.value}
                onChange={(event) => setContacts((items) => items.map((item, i) => (i === index ? { ...item, value: event.target.value } : item)))}
              />
              <button type="button" className="admin-button admin-button-ghost-danger admin-button-sm" onClick={() => setContacts((items) => items.filter((_, i) => i !== index))}>
                Xóa
              </button>
            </div>
          ))}
        </fieldset>

        <fieldset disabled={published} className="space-y-3">
          <legend className="text-xs font-extrabold text-[#3b4152]">Tiện ích</legend>
          <div className="flex flex-wrap gap-2">
            {knownFacilities.length === 0 && <p className="text-xs text-[#8a90a0]">Chưa có tiện ích nào. Thêm tiện ích mới bên dưới.</p>}
            {knownFacilities.map((item) => {
              const selected = selectedFacilities.some((entry) => entry.slug === item.slug)
              return (
                <button
                  key={item.slug}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleFacility(item)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${selected ? 'border-[#034ea2] bg-[#034ea2] text-white' : 'border-[#d5dbe6] bg-white text-[#3b4152] hover:border-[#034ea2]'}`}
                >
                  {item.name}
                </button>
              )
            })}
          </div>
          <div className="flex gap-2">
            <input
              className={inputClass}
              placeholder="Tiện ích mới (ví dụ: Bãi đỗ xe)"
              maxLength={120}
              value={newFacility}
              onChange={(event) => setNewFacility(event.target.value)}
            />
            <button
              type="button"
              className="admin-button admin-button-secondary"
              disabled={!slugify(newFacility)}
              onClick={() => {
                const item = { slug: slugify(newFacility), name: newFacility.trim() }
                if (!selectedFacilities.some((entry) => entry.slug === item.slug)) {
                  setSelectedFacilities((current) => [...current, item])
                }
                setNewFacility('')
              }}
            >
              Thêm
            </button>
          </div>
        </fieldset>
      </form>
    </Drawer>
  )
}
