export function useHubMotion() {
  const { settings } = useAccountSettings()
  const systemMotion = usePreferredReducedMotion()
  return computed(() => !settings.value.accessibility.reducedMotion && systemMotion.value !== 'reduce')
}
