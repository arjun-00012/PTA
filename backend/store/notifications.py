"""
Order confirmation notifications (Email via Resend/SMTP + WhatsApp Cloud API).

All notification calls fail softly with structured logging so checkout or
Razorpay webhooks are never blocked by transient mail/WhatsApp errors.
"""

import logging
import urllib.parse
from zoneinfo import ZoneInfo

import requests
from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.utils import timezone

logger = logging.getLogger(__name__)
IST = ZoneInfo("Asia/Kolkata")


def format_order_time_ist(dt) -> str:
    if not dt:
        return "—"
    return timezone.localtime(dt, IST).strftime("%d %b %Y, %I:%M %p IST")


def build_whatsapp_order_summary(order) -> str:
    items_lines = "\n".join(
        f"- {it.product_name} ({it.weight}) x {it.quantity} = ₹{it.line_total}"
        for it in order.items.all()
    )
    order_time = format_order_time_ist(order.created_at)
    return (
        f"New Paid Order: {order.order_number}\n"
        f"Time: {order_time}\n"
        f"Customer: {order.customer_name} ({order.customer_phone})\n"
        f"Total: ₹{order.total_amount}\n"
        f"Payment ID: {order.razorpay_payment_id or '—'}\n"
        f"Address: {order.address_line1}, {order.city}, {order.state} - {order.pincode}\n\n"
        f"Items:\n{items_lines}"
    )


def build_admin_whatsapp_link(order) -> str:
    phone = "".join(ch for ch in (settings.WHATSAPP_ADMIN_PHONE or "919747196573") if ch.isdigit())
    text = urllib.parse.quote(build_whatsapp_order_summary(order))
    return f"https://wa.me/{phone}?text={text}"


def _send_via_resend(to_emails: list[str], subject: str, html_body: str, text_body: str) -> bool:
    api_key = (settings.RESEND_API_KEY or "").strip()
    if not api_key:
        return False
    try:
        resp = requests.post(
            "https://api.resend.com/emails",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "from": settings.DEFAULT_FROM_EMAIL,
                "to": to_emails,
                "subject": subject,
                "html": html_body,
                "text": text_body,
            },
            timeout=10,
        )
        if resp.status_code >= 400:
            logger.warning("Resend email failed (%s): %s", resp.status_code, resp.text)
            return False
        return True
    except Exception as exc:
        logger.warning("Resend email exception: %s", exc)
        return False


def _send_email(to_emails: list[str], subject: str, html_body: str, text_body: str):
    clean_to = [e for e in to_emails if e]
    if not clean_to:
        return
    if _send_via_resend(clean_to, subject, html_body, text_body):
        return
    try:
        msg = EmailMultiAlternatives(
            subject=subject,
            body=text_body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=clean_to,
        )
        msg.attach_alternative(html_body, "text/html")
        msg.send(fail_silently=False)
    except Exception as exc:
        logger.warning("SMTP email failed for %s: %s", clean_to, exc)


def _send_whatsapp_cloud_alert(order):
    token = (settings.WHATSAPP_TOKEN or "").strip()
    phone_id = (settings.WHATSAPP_PHONE_NUMBER_ID or "").strip()
    admin_phone = "".join(ch for ch in (settings.WHATSAPP_ADMIN_PHONE or "") if ch.isdigit())
    if not (token and phone_id and admin_phone):
        return
    try:
        url = f"https://graph.facebook.com/v20.0/{phone_id}/messages"
        resp = requests.post(
            url,
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
            json={
                "messaging_product": "whatsapp",
                "to": admin_phone,
                "type": "text",
                "text": {"body": build_whatsapp_order_summary(order)},
            },
            timeout=10,
        )
        if resp.status_code >= 400:
            logger.warning("WhatsApp API failed (%s): %s", resp.status_code, resp.text)
    except Exception as exc:
        logger.warning("WhatsApp API exception: %s", exc)


def send_order_paid_notifications(order):
    items = list(order.items.all())
    rows_html = "".join(
        f"<tr><td style='padding:6px 8px;border-bottom:1px solid #eee'>{it.product_name} ({it.weight})</td>"
        f"<td style='padding:6px 8px;border-bottom:1px solid #eee;text-align:center'>{it.quantity}</td>"
        f"<td style='padding:6px 8px;border-bottom:1px solid #eee;text-align:right'>₹{it.line_total}</td></tr>"
        for it in items
    )
    rows_text = "\n".join(
        f"- {it.product_name} ({it.weight}) x {it.quantity} = ₹{it.line_total}" for it in items
    )

    address_text = (
        f"{order.customer_name}\n"
        f"{order.address_line1}{', ' + order.address_line2 if order.address_line2 else ''}\n"
        f"{order.city}, {order.state} - {order.pincode}\n"
        f"Phone: {order.customer_phone}"
    )

    order_time_ist = format_order_time_ist(order.created_at)
    customer_subject = f"Order Confirmed: {order.order_number} — PTA Pickles"
    customer_text = (
        f"Hi {order.customer_name},\n\n"
        f"Thank you for ordering from PTA Pickles! Your payment is confirmed.\n"
        f"Order Number: {order.order_number}\n"
        f"Order Time: {order_time_ist}\n"
        f"Razorpay Payment ID: {order.razorpay_payment_id or '—'}\n\n"
        f"Items:\n{rows_text}\n\n"
        f"Subtotal: ₹{order.subtotal}\n"
        f"Shipping: ₹{order.shipping_fee}\n"
        f"Total Paid: ₹{order.total_amount}\n\n"
        f"Delivery Address:\n{address_text}\n\n"
        f"Questions? Call or WhatsApp us at +91 9747196573.\n"
        f"— PTA Pickles (Calicut, Kerala)"
    )
    customer_html = f"""
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#1F2937">
      <div style="height:6px;background:linear-gradient(90deg,#D32027 0%,#D32027 42%,#F4C400 42%,#F4C400 58%,#2E8B31 58%,#2E8B31 100%)"></div>
      <div style="padding:24px;background:#FFFFFF;border:1px solid #E5E7EB">
        <h2 style="margin:0;color:#D32027">Thank you for your order!</h2>
        <p style="font-size:14px;color:#4B5563">Hi {order.customer_name}, your payment for <strong>{order.order_number}</strong> is confirmed and we are packing your pickles fresh in Calicut.</p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px">
          <thead>
            <tr style="background:#FAFAF7">
              <th style="text-align:left;padding:8px">Item</th>
              <th style="text-align:center;padding:8px">Qty</th>
              <th style="text-align:right;padding:8px">Amount</th>
            </tr>
          </thead>
          <tbody>{rows_html}</tbody>
        </table>
        <p style="font-size:14px;margin:4px 0"><strong>Subtotal:</strong> ₹{order.subtotal} &nbsp;|&nbsp; <strong>Shipping:</strong> ₹{order.shipping_fee}</p>
        <p style="font-size:16px;color:#D32027;margin:6px 0"><strong>Total Paid: ₹{order.total_amount}</strong></p>
        <p style="font-size:12px;color:#4B5563">Order Time: {order_time_ist} &nbsp;|&nbsp; Payment ID: {order.razorpay_payment_id or '—'}</p>
        <div style="margin-top:16px;padding:12px;background:#EDF7ED;border-radius:8px;font-size:13px">
          <strong style="color:#2E8B31">Delivery Address</strong><br/>
          {address_text.replace(chr(10), '<br/>')}
        </div>
        <p style="margin-top:20px;font-size:12px;color:#4B5563">Need help? Call or WhatsApp <strong>+91 9747196573</strong> · ptapickles@gmail.com</p>
      </div>
    </div>
    """

    _send_email([order.customer_email], customer_subject, customer_html, customer_text)

    admin_email = (settings.ORDER_ALERT_EMAIL or "").strip()
    if admin_email and admin_email.lower() != (order.customer_email or "").lower():
        wa_link = build_admin_whatsapp_link(order)
        admin_subject = f"[NEW PAID ORDER] {order.order_number} — ₹{order.total_amount}"
        admin_text = build_whatsapp_order_summary(order) + f"\n\nOpen WhatsApp: {wa_link}"
        admin_html = (
            f"<pre style='font-family:monospace;font-size:13px'>{build_whatsapp_order_summary(order)}</pre>"
            f"<p><a href='{wa_link}'>Open WhatsApp Summary</a></p>"
        )
        _send_email([admin_email], admin_subject, admin_html, admin_text)

    _send_whatsapp_cloud_alert(order)
