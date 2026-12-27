import { useEffect, useState } from 'react'

const PHONE_WIDTH = 700 // the same as in styles/phone.css

export function isPhoneWidth(): boolean {
  return window.innerWidth <= PHONE_WIDTH
}

/** For things that phone.css can't do alone, because on a phone something else is drawn. */
export function useIsPhone(): boolean {
  const [isPhone, setIsPhone] = useState(isPhoneWidth)

  // the window can get narrower, or the phone can be turned sideways
  useEffect(() => {
    const check = () => setIsPhone(isPhoneWidth())
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  return isPhone
}
