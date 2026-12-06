import { useEffect, useState } from 'react'

const ADMIN_PREVIEW_KEY = 'wbAdminPreview'
export const ADMIN_PREVIEW_EVENT = 'wordblaster:admin-preview-changed'

/**
 * Admin Staging / Preview Mode lets an authenticated admin (verified via
 * sessionStorage.adminToken from /admin-portal-x7k9) unlock and test ANY
 * subject (Maths, English, French, CAT4) at any time — bypassing today's
 * 2-subject learner lock without crediting learner focus rewards or polluting
 * real student logs.
 */
export function hasAdminToken() {
  try {
    return Boolean(sessionStorage.getItem('adminToken'))
  } catch {
    return false
  }
}

export function isAdminPreviewMode() {
  try {
    return Boolean(
      sessionStorage.getItem('adminToken') &&
      sessionStorage.getItem(ADMIN_PREVIEW_KEY) === '1'
    )
  } catch {
    return false
  }
}

export function enableAdminPreviewMode() {
  if (!hasAdminToken()) return false
  try {
    sessionStorage.setItem(ADMIN_PREVIEW_KEY, '1')
    window.dispatchEvent(new CustomEvent(ADMIN_PREVIEW_EVENT, { detail: { active: true } }))
    return true
  } catch {
    return false
  }
}

export function disableAdminPreviewMode() {
  try {
    sessionStorage.removeItem(ADMIN_PREVIEW_KEY)
    window.dispatchEvent(new CustomEvent(ADMIN_PREVIEW_EVENT, { detail: { active: false } }))
  } catch {
    // Ignore storage errors
  }
}

export function useAdminPreviewMode() {
  const [active, setActive] = useState(() => isAdminPreviewMode())

  useEffect(() => {
    const sync = () => setActive(isAdminPreviewMode())
    window.addEventListener(ADMIN_PREVIEW_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(ADMIN_PREVIEW_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  return active
}
