export const PORTAL = 'https://suburbanpestcontrol.myserviceaccount.com/login';
export const PHONE = '914-375-0811';

export const STAR_IDS = [2, 3, 5, 7, 9, 12];

export const SECTIONS = [
  { id: 's0', name: 'Past due and balance', templateIds: [2, 3, 1, 4, 8, 16, 15] },
  { id: 's1', name: 'Credit card and payment method', templateIds: [5, 17, 7, 6, 13, 14] },
  { id: 's2', name: 'Termite (Sentricon)', templateIds: [9, 10] },
  { id: 's3', name: 'Voicemail scripts', templateIds: [12, 11] }
];

// Exact 17 templates copied verbatim from Accounts Receivable Email Templates 1.html
// Visible titles have "1."–"17." prefixes stripped; {{SIG}} expands to the user's Sending As signature.
export const TEMPLATES = [
  {
    id: 1,
    tone: 'Standard',
    t: 'Outstanding balance with invoice and aging breakdown',
    w: 'Use when an account has several unpaid invoices.',
    s: 'Follow-Up – Outstanding Balance of $[Total]',
    b:
      'Good Afternoon [Name],\n\nI’m following up regarding the outstanding balance of $[Total] on your account for [Service address].\n\nOur records indicate that the balance consists of [number] unpaid invoices for [Service type]. For clarification, the invoice and aging breakdown is as follows:\n\nCurrent: Invoice #[Number] – $[Amount] ([Date])\n30 Days: Invoice #[Number] – $[Amount] ([Date])\n60 Days: Invoice #[Number] – $[Amount] ([Date])\n90 Days: Invoice #[Number] – $[Amount] ([Date])\n\nTotal Outstanding Balance: $[Total]\n\nPlease review the outstanding balance and provide an update on the payment status as soon as possible. If payment has already been made, kindly let us know so we can verify and update our records. Otherwise, we request that you arrange payment promptly to bring the account up to date.\n\nYou may submit payment through our online portal:\n' +
      PORTAL +
      '\n\nIf you have any questions or need assistance, please contact our office at ' +
      PHONE +
      '.\n\nYour prompt attention to this outstanding balance is appreciated. We look forward to your response.\n\nSincerely,\n{{SIG}}'
  },
  {
    id: 2,
    tone: 'Standard',
    t: 'General follow-up on outstanding balance',
    w: 'No month or invoice details mentioned; nothing attached.',
    b:
      'Good Afternoon,\n\nI’m following up regarding the outstanding balance of $[Balance] on your account. Please review your account and advise us of the payment status as soon as possible.\n\nIf payment has already been made, please let me know so I can investigate further. If payment is still pending, we request that you arrange payment promptly to bring your account up to date.\n\nYou may submit payment through our online portal:\n' +
      PORTAL +
      '\n\nIf you have any questions or need assistance, please contact our office at ' +
      PHONE +
      '.\n\nWe appreciate your prompt attention to this matter and look forward to your response.\n\nThank you,\nAccounts Receivable\nSuburban Pest Control'
  },
  {
    id: 3,
    tone: 'Firm',
    t: '60 days past due',
    w: 'For accounts with an invoice 60 days old.',
    b:
      'Good Afternoon,\n\nDuring a recent accounting review, it was noted that your account has an outstanding invoice that is now 60 days past due, with a balance of $[Balance]. Please review your account and advise us of the payment status as soon as possible.\n\nWe request that you arrange payment promptly to bring your account up to date and prevent the balance from becoming further overdue.\n\nYou may submit payment through our online portal:\n' +
      PORTAL +
      '\n\nIf you have any questions or need assistance, please contact our office at ' +
      PHONE +
      '.\n\nThank you for your prompt attention to this matter.\n\nSincerely,\nAccounts Receivable\nSuburban Pest Control'
  },
  {
    id: 4,
    tone: 'Friendly',
    t: 'Friendly reminder (account is current)',
    w: 'Soft tone for a small pending balance on an otherwise current account.',
    b:
      'Good Afternoon,\n\nI hope you’re doing well!\n\nWhile reviewing our accounts, I noticed that there is still a small pending balance on your account. We kindly ask you to review it and arrange payment at your convenience.\n\nYou can easily make a payment through our online portal:\n' +
      PORTAL +
      '\n\nIf you have any questions or need assistance, please feel free to contact our office at ' +
      PHONE +
      '. We’ll be happy to help!\n\nThank you for your continued business and for taking care of this.\n\nWarm regards,\nAccounts Receivable\nSuburban Pest Control'
  },
  {
    id: 5,
    tone: 'Standard',
    t: 'Credit card on file could not be processed',
    w: 'Card declined or failed.',
    s: 'Payment Method Review',
    b:
      'Good Afternoon,\n\nWe’re reaching out to let you know that the credit card currently on file was unable to be processed.\n\nPlease review your payment method and update the card information if needed. You can conveniently update your payment method or make a payment through our online portal:\n' +
      PORTAL +
      '\n\nIf you have any questions or need assistance, please feel free to contact our office at ' +
      PHONE +
      '.\n\nThank you,\n{{SIG}}'
  },
  {
    id: 6,
    tone: 'Standard',
    t: 'Card could not be processed (invoice attached version)',
    w: 'Same as above, with a line about the attached invoice.',
    s: 'Payment Method Review',
    b:
      'Good Afternoon,\n\nWe’re reaching out to let you know that the credit card currently on file was unable to be processed.\n\nI have attached the invoice for your reference. Please review your payment method and update the card information if needed. You can conveniently update your payment method or make a payment through our online portal:\n' +
      PORTAL +
      '\n\nIf you have any questions or need assistance, please feel free to contact our office at ' +
      PHONE +
      '.\n\nThank you,\n{{SIG}}'
  },
  {
    id: 7,
    tone: 'Standard',
    t: 'Credit card on file has expired',
    w: 'Expired card notice.',
    s: 'Credit Card Update Required',
    b:
      'Good Afternoon,\n\nWe’re reaching out to let you know that the credit card currently on file for your account has expired and can no longer be processed.\n\nPlease review your payment method and update your card information at your earliest convenience. You can conveniently update your payment method or make a payment through our online portal:\n' +
      PORTAL +
      '\n\nIf you have any questions or need assistance, please feel free to contact our office at ' +
      PHONE +
      '.\n\nThank you,\n{{SIG}}'
  },
  {
    id: 8,
    tone: 'Standard',
    t: 'Commercial accounts: past due invoices attached',
    w: 'For commercial accounts; attach the past due invoices and current open invoices.',
    b:
      'Good Afternoon,\n\nDuring a recent accounting audit, it was noted that the above location has past due unpaid invoices. I’ve attached them for your reference. Please review and let me know the status of payment. I’ve also included current open invoices.\n\nThank you,\n{{SIG}}'
  },
  {
    id: 9,
    tone: 'Friendly',
    t: 'Termite (Sentricon): customer considering cancelling',
    w: 'Retention-focused, polite follow-up after a cancellation conversation. Works as an email or text.',
    b:
      'Hello! This is Aditi from Suburban Pest Control. I’m following up regarding our recent conversation about your Sentricon termite protection service.\n\nWe understand you were considering canceling and wanted some time to think it over. Before making a final decision, we’d be happy to answer any questions or discuss any concerns you may have. We’d love the opportunity to help you continue protecting your home from termites.\n\nWhen you have a chance, please give us a call at ' +
      PHONE +
      ' to let us know how you’d like to proceed. If you do decide to cancel, we’ll schedule the removal of the Sentricon stations, and your termite protection coverage will end once they are removed.\n\nThank you, and we look forward to hearing from you.'
  },
  {
    id: 10,
    tone: 'Friendly',
    t: 'Termite renewal: friendly payment reminder',
    w: 'For a customer who agreed to renew and said they’d mail payment.',
    s: 'Friendly Reminder Regarding Your Termite Renewal Payment',
    b:
      'Dear [Name],\n\nI hope you’re doing well.\n\nI’m just following up regarding your recent conversation with [Rep name] about renewing your Sentricon termite protection service. We appreciate your decision to continue protecting your home and your commitment to mailing your renewal payment.\n\nIf you have already sent your payment, thank you! If not, this is just a friendly reminder to mail it at your earliest convenience so there is no interruption in your termite protection coverage.\n\nIf you have any questions or need assistance, please don’t hesitate to contact our office. We’re always happy to help.\n\nThank you for choosing Suburban Pest Control. We appreciate your business and look forward to continuing to protect your home.\n\nBest regards,\nAditi\nSuburban Pest Control\n' +
      PHONE
  },
  {
    id: 11,
    tone: 'Standard',
    t: 'Voicemail: termite renewal past due',
    w: 'Phone script. Mentions Sentricon station removal if the renewal stays unpaid.',
    b:
      'Hello, this is Aditi with Suburban Pest Control. I’m calling regarding the termite protection plan for your property at [Address].\n\nOur records indicate that your annual termite renewal invoice is currently past due. The invoice was sent at the end of [Month], and we have not yet received payment.\n\nI’m calling to see if we can help get the account brought up to date. Please note that if the renewal is not paid, we will need to schedule the removal of the Sentricon termite stations from the property, as they remain the property of Sentricon.\n\nPlease give me a call at ' +
      PHONE +
      ' at your earliest convenience so we can discuss your account and resolve this matter.\n\nAgain, this is Aditi with Suburban Pest Control at ' +
      PHONE +
      '. Thank you, and I look forward to speaking with you. Have a great day.'
  },
  {
    id: 12,
    tone: 'Standard',
    t: 'Voicemail: general outstanding balance',
    w: 'Phone script for any customer; no service mentioned, just the amount due.',
    b:
      'Hello, this is Aditi calling from Suburban Pest Control.\n\nI’m calling regarding an outstanding balance on your account. Our records indicate that there is a past-due balance of $[Amount] that still needs attention.\n\nPlease give me a call at ' +
      PHONE +
      ' at your earliest convenience so we can discuss your account and arrange payment.\n\nAgain, this is Aditi with Suburban Pest Control. You can reach me at ' +
      PHONE +
      '. Thank you, and I look forward to speaking with you.'
  },
  {
    id: 13,
    tone: 'Standard',
    t: 'Reply: how to update a payment method',
    w: 'When a customer asks how to change the card or payment method on file.',
    b:
      'Hi,\n\nYou can update your payment method securely through our customer portal by logging in here: suburbanpestcontrol.myserviceaccount.com\n\nOnce logged in, you can enter your updated credit card information and make a payment directly through the portal. If you haven’t registered for the portal yet, please let us know and we can send you an invitation to set up your account.\n\nAlternatively, you can call our office at ' +
      PHONE +
      ' and a representative can assist you with updating the payment method.\n\nKind Regards,\nAditi'
  },
  {
    id: 14,
    tone: 'Standard',
    t: 'Reply: customer emailed card details',
    w: 'When a customer sends partial or full card info by email. Directs them to the office or portal.',
    b:
      'Dear [Name],\n\nThank you for your email.\n\nFor your security, we are unable to update credit card information using only the last four digits, as the full card number is encrypted in our system. To update your payment details, please either:\n\n• Call our office at ' +
      PHONE +
      ', and we will be happy to assist you, or\n• Log in to your customer portal and securely update your payment information there: ' +
      PORTAL +
      '\n\nFor your protection, we also recommend not sending card details by email.\n\nThank you, and please let us know if you have any questions.\n\nBest regards,\nAditi\nSuburban Pest Control of NY Inc.'
  },
  {
    id: 15,
    tone: 'Firm',
    t: 'Formal letter: 60 days past due (mailed notice)',
    w: 'Printed notice on company letterhead, with the customer portal features listed.',
    b:
      'Suburban Pest Control of NY Inc.\nP.O. Box 23016\nNew York, NY 10087-3016\n914-375-0811\n\n[Date]\n[Customer name]\n[Street address]\n[City, State ZIP]\n\nDear Customer,\n\nWe are writing to inform you that your account is now 60 days past due, with an outstanding balance of $[Balance].\n\nPlease contact us as soon as possible to discuss your payment options and bring your account up to date.\n\nFor your convenience, you can manage your account through our online customer portal, where you can:\n\n• View and print invoices, statements, and payment history\n• Make secure online payments\n• View service reports and upcoming appointments\n• Request service dates\n• Submit questions or concerns\n• Manage multiple locations under one main account\n\nPlease use the link below to access or set up your online account:\n' +
      PORTAL +
      '\n\nIf you have already submitted your payment, please disregard this notice. Otherwise, we appreciate your prompt attention to this matter and thank you for your continued business.\n\nStay safe and healthy!\n\nSincerely,\nAccounts Receivable\nSuburban Pest Control of NY Inc.'
  },
  {
    id: 16,
    tone: 'Firm',
    t: 'Commercial accounts: 60 days past due with balance',
    w: 'Email for commercial accounts with an invoice 60 days old. Attach the past due and current open invoices.',
    s: 'Past Due Balance of $[Balance] – 60 Days',
    b:
      'Good Afternoon,\n\nDuring a recent accounting audit, it was noted that the above location has an outstanding balance of $[Balance] that is now 60 days past due. I’ve attached the past due invoices for your reference, along with the current open invoices.\n\nPlease review and let me know the status of payment. If payment has already been made, please let me know so I can investigate further. Otherwise, we request that you arrange payment promptly to bring the account up to date and prevent the balance from becoming further overdue.\n\nYou may submit payment through our online portal:\n' +
      PORTAL +
      '\n\nIf you have any questions or need assistance, please contact our office at ' +
      PHONE +
      '.\n\nThank you for your prompt attention to this matter.\n\nSincerely,\n{{SIG}}'
  },
  {
    id: 17,
    tone: 'Firm',
    t: 'Credit card declined: firm notice',
    w: 'Stronger follow-up when the card on file was declined.',
    s: 'Urgent: Payment Method Declined – Action Required',
    b:
      'Good Afternoon,\n\nThe credit card currently on file for your account was declined, and we were unable to process your payment.\n\nPlease update your card information or make a payment through our online portal immediately to avoid any further delays or interruption to your account:\n' +
      PORTAL +
      '\n\nIf we do not receive an updated payment method or payment promptly, your account may be subject to further action.\n\nIf you have any questions or need assistance, please contact our office at ' +
      PHONE +
      '.\n\nThank you for your immediate attention to this matter.\n\nSincerely,\n{{SIG}}'
  }
];
