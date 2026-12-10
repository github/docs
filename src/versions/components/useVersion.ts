import { useRouter } from 'next/router'

type VersionInfo = {
  currentVersion: string
  isEnterprise: boolean
  isEnterpriseCloud: boolean
  isEnterpriseServer: boolean
}
export const DEFAULT_VERSION = 'free-pro-team@latest'
export const useVersion = (): VersionInfo => {
  const router = useRouter()
  const { versionId } = router.query
  // Next.js puts query string values in router.query, so trust versionId only from the route path.
  const currentVersion =
    router.pathname?.includes('[versionId]') && typeof versionId === 'string' && versionId
      ? versionId
      : DEFAULT_VERSION
  return {
    currentVersion,
    isEnterprise: currentVersion.includes('enterprise'),
    isEnterpriseCloud: currentVersion.includes('cloud'),
    isEnterpriseServer: currentVersion.includes('enterprise-server'),
  }
}
