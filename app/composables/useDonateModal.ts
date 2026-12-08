export function useDonateModal() {
    const open = useState('donate-modal-open', () => false)
    const posthog = usePostHog()

    function show(location: string) {
        posthog?.capture('donate_clicked', { location })
        open.value = true
    }

    return { open, show }
}
