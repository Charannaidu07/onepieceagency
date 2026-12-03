from io import BytesIO
from zoneinfo import ZoneInfo
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas


IST = ZoneInfo("Asia/Kolkata")


def format_inr(paise: int) -> str:
    rupees = paise / 100
    return f"INR {rupees:,.2f}"


def _draw_header(pdf: canvas.Canvas, doc_title: str, doc_number: str) -> float:
    width, height = A4
    pdf.setFillColor(colors.HexColor("#08111D"))
    pdf.rect(0, height - 105, width, 105, stroke=0, fill=1)
    pdf.setFillColor(colors.HexColor("#D4AF37"))
    pdf.setFont("Helvetica-Bold", 18)
    pdf.drawString(40, height - 42, "ONE PIECE AGENCY")
    pdf.setFont("Helvetica", 9)
    pdf.setFillColor(colors.HexColor("#F2D58A"))
    pdf.drawString(40, height - 58, "RUN LAST WIN FIRST  |  Kurnool, Andhra Pradesh - 518001  |  +91 9581397831 / 7337475787")

    pdf.setFillColor(colors.white)
    pdf.setFont("Helvetica-Bold", 14)
    pdf.drawRightString(width - 40, height - 42, doc_title)
    pdf.setFont("Helvetica", 10)
    pdf.drawRightString(width - 40, height - 60, doc_number)
    return height - 135


def build_invoice_pdf(*, invoice, booking, customer, gstin: str = "") -> bytes:
    buf = BytesIO()
    pdf = canvas.Canvas(buf, pagesize=A4)
    y = _draw_header(pdf, "TAX INVOICE / STATEMENT" if gstin else "BOOKING INVOICE", invoice.invoice_number)

    pdf.setFillColor(colors.black)
    pdf.setFont("Helvetica-Bold", 11)
    pdf.drawString(40, y, "Billed To:")
    pdf.setFont("Helvetica", 10)
    pdf.drawString(40, y - 16, f"{customer.name} ({customer.phone})")
    pdf.drawString(40, y - 30, customer.email)
    if gstin:
        pdf.drawRightString(555, y, f"Agency GSTIN: {gstin}")
    issued_ist = invoice.issued_at.astimezone(IST).strftime("%d %b %Y, %I:%M %p IST")
    pdf.drawRightString(555, y - 16, f"Issued: {issued_ist}")
    pdf.drawRightString(555, y - 30, f"Booking Ref: {booking.reference_code}")

    y -= 65
    pdf.setStrokeColor(colors.HexColor("#D4AF37"))
    pdf.line(40, y, 555, y)
    y -= 22
    pdf.setFont("Helvetica-Bold", 10)
    pdf.drawString(40, y, "Service Description")
    pdf.drawRightString(555, y, "Amount")
    y -= 18
    pdf.setFont("Helvetica", 10)
    pdf.drawString(40, y, booking.title[:72])
    pdf.drawRightString(555, y, format_inr(invoice.subtotal_paise))

    y -= 26
    if invoice.discount_paise > 0:
        pdf.drawString(40, y, "Discount")
        pdf.drawRightString(555, y, f"- {format_inr(invoice.discount_paise)}")
        y -= 18
    if gstin and invoice.tax_paise > 0:
        pdf.drawString(40, y, "Applicable GST")
        pdf.drawRightString(555, y, format_inr(invoice.tax_paise))
        y -= 18

    pdf.line(40, y, 555, y)
    y -= 20
    pdf.setFont("Helvetica-Bold", 11)
    pdf.drawString(40, y, "Total Invoice Amount")
    pdf.drawRightString(555, y, format_inr(invoice.total_paise))
    y -= 18
    pdf.setFont("Helvetica", 10)
    pdf.drawString(40, y, "Paid Amount")
    pdf.drawRightString(555, y, format_inr(booking.paid_amount_paise))
    y -= 16
    pdf.drawString(40, y, "Remaining Balance")
    pdf.drawRightString(555, y, format_inr(booking.remaining_amount_paise))

    pdf.setFont("Helvetica", 9)
    pdf.setFillColor(colors.grey)
    pdf.drawString(40, 50, "Computer-generated invoice from One Piece Agency (https://onepieceagency.in).")
    pdf.save()
    return buf.getvalue()


def build_quotation_pdf(*, quotation, booking, customer) -> bytes:
    buf = BytesIO()
    pdf = canvas.Canvas(buf, pagesize=A4)
    y = _draw_header(pdf, f"QUOTATION (v{quotation.version})", quotation.quotation_number)

    pdf.setFillColor(colors.black)
    pdf.setFont("Helvetica-Bold", 11)
    pdf.drawString(40, y, f"Prepared For: {customer.name} ({customer.phone})")
    pdf.setFont("Helvetica", 10)
    pdf.drawString(40, y - 16, f"Booking: {booking.reference_code} — {booking.title}")
    pdf.drawString(40, y - 32, f"Status: {quotation.status} | Agency Accepted: {quotation.agency_accepted} | Customer Accepted: {quotation.customer_accepted}")

    y -= 62
    pdf.setFont("Helvetica-Bold", 10)
    pdf.drawString(40, y, "Item")
    pdf.drawRightString(380, y, "Qty")
    pdf.drawRightString(465, y, "Unit Price")
    pdf.drawRightString(555, y, "Line Total")
    pdf.line(40, y - 6, 555, y - 6)
    y -= 22

    pdf.setFont("Helvetica", 10)
    for item in quotation.items:
        pdf.drawString(40, y, item.description[:48])
        pdf.drawRightString(380, y, str(item.quantity))
        pdf.drawRightString(465, y, format_inr(item.unit_price_paise))
        pdf.drawRightString(555, y, format_inr(item.line_total_paise))
        y -= 18

    y -= 10
    pdf.line(40, y, 555, y)
    y -= 20
    pdf.setFont("Helvetica-Bold", 11)
    pdf.drawString(40, y, "Total Quotation")
    pdf.drawRightString(555, y, format_inr(quotation.total_paise))
    y -= 18
    pdf.setFont("Helvetica", 10)
    pdf.drawString(40, y, "Advance Required")
    pdf.drawRightString(555, y, format_inr(quotation.advance_paise))
    y -= 16
    pdf.drawString(40, y, "Remaining Balance")
    pdf.drawRightString(555, y, format_inr(quotation.remaining_paise))

    if quotation.terms:
        y -= 28
        pdf.setFont("Helvetica-Bold", 10)
        pdf.drawString(40, y, "Terms & Conditions:")
        pdf.setFont("Helvetica", 9)
        pdf.drawString(40, y - 14, quotation.terms[:105])

    pdf.save()
    return buf.getvalue()
