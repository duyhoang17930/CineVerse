import { PublicApiError } from './client'

/** Vietnamese, customer-safe wording for API error codes. Raw server text is never shown. */
const messages: Record<string, string> = {
  AUTH_REQUIRED: 'Vui lòng đăng nhập để tiếp tục.',
  UNAUTHENTICATED: 'Vui lòng đăng nhập để tiếp tục.',
  RATE_LIMITED: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.',
  SEAT_UNAVAILABLE: 'Ghế bạn chọn vừa có người giữ hoặc đã bán. Vui lòng chọn ghế khác.',
  HOLD_UNAVAILABLE: 'Ghế bạn chọn vừa có người giữ hoặc đã bán. Vui lòng chọn ghế khác.',
  SEAT_GROUP_INCOMPLETE: 'Ghế đôi phải được chọn cả cặp.',
  SEAT_SELECTION_INVALID: 'Lựa chọn ghế không hợp lệ. Vui lòng chọn lại.',
  HOLD_EXPIRED: 'Thời gian giữ ghế đã hết. Vui lòng chọn ghế lại.',
  HOLD_NOT_FOUND: 'Không tìm thấy lượt giữ ghế. Vui lòng chọn ghế lại.',
  HOLD_ALREADY_ORDERED: 'Các ghế này đã được dùng cho một đơn hàng khác.',
  QUOTE_EXPIRED: 'Báo giá đã hết hạn. Vui lòng chọn ghế lại để lấy giá mới.',
  QUOTE_ALREADY_USED: 'Báo giá này đã được dùng để tạo đơn hàng.',
  QUOTE_NOT_FOUND: 'Không tìm thấy báo giá. Vui lòng chọn ghế lại.',
  QUOTE_INVALID: 'Không thể tính giá cho lựa chọn này. Vui lòng thử lại.',
  CHECKOUT_QUOTE_INVALID: 'Không thể tính giá cho lựa chọn này. Vui lòng thử lại.',
  CONCESSION_UNAVAILABLE: 'Một món bắp nước vừa ngừng bán. Vui lòng chọn lại.',
  CONCESSION_PRICE_EXPIRED: 'Giá bắp nước đã thay đổi. Vui lòng chọn lại.',
  CONCESSION_PRICE_AMBIGUOUS: 'Món bắp nước này tạm thời không thể đặt.',
  PRICE_UNAVAILABLE:
    'Suất chiếu này chưa có giá vé áp dụng nên chưa thể đặt. Vui lòng chọn suất khác hoặc gọi hotline 1900 2224.',
  SESSION_UNAVAILABLE: 'Suất chiếu này đã ngừng bán vé. Vui lòng chọn suất khác.',
  ORDER_NOT_FOUND: 'Không tìm thấy đơn hàng.',
  ORDER_CANNOT_CANCEL: 'Đơn hàng này không thể hủy.',
  SUPPORT_CONSENT_UNAVAILABLE:
    'Chức năng gửi góp ý đang tạm ngưng. Vui lòng gọi hotline 1900 2224.',
  BOOKING_UNAVAILABLE: 'Hệ thống đặt vé đang bận. Vui lòng thử lại sau.',
  BOOKING_TIMEOUT: 'Hệ thống đặt vé phản hồi chậm. Vui lòng thử lại.',
}

export function customerErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof PublicApiError) {
    if (error.code && messages[error.code]) return messages[error.code]!
    if (error.status === 401) return messages.AUTH_REQUIRED!
    if (error.status === 429) return messages.RATE_LIMITED!
    if (error.status === 0 || error.status >= 500)
      return 'Không thể kết nối hệ thống. Vui lòng thử lại sau.'
  }
  return fallback
}
