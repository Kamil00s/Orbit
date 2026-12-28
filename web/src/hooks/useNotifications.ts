import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  fetchNotificationSettings,
  sendTestNotification,
  setReminderMinutes,
} from '../api/client'
import { refreshPushDevice, turnOffPush, turnOnPush } from '../api/pushDevice'

const SETTINGS_KEY = ['notifications']
const DEVICE_KEY = ['push-device']

export function useNotificationSettings() {
  return useQuery({ queryKey: SETTINGS_KEY, queryFn: fetchNotificationSettings })
}

/** Are notifications on in this browser? `publicKey` is missing until the settings load. */
export function usePushDevice(publicKey: string | undefined) {
  return useQuery({
    queryKey: [...DEVICE_KEY, publicKey],
    queryFn: () => refreshPushDevice(publicKey ?? ''),
    enabled: publicKey !== undefined,
    staleTime: Infinity, // changes only when we change it, below
  })
}

export function useTurnOnPush() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: turnOnPush,
    onSettled: () => queryClient.invalidateQueries({ queryKey: DEVICE_KEY }),
  })
}

export function useTurnOffPush() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: turnOffPush,
    onSettled: () => queryClient.invalidateQueries({ queryKey: DEVICE_KEY }),
  })
}

export function useSetReminderMinutes() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: setReminderMinutes,
    onSettled: () => queryClient.invalidateQueries({ queryKey: SETTINGS_KEY }),
  })
}

export function useSendTestNotification() {
  return useMutation({ mutationFn: sendTestNotification })
}
