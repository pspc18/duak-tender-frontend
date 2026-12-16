import { ArrowRight, BellRing, CalendarClock } from 'lucide-react'
import Modal from './Modal'
import { formatIndianDateTime } from '../utils/dateTime'

export default function FollowupReminderModal({ reminder, onClose, onOpen }){
  if(!reminder)return null
  const isTicket=reminder.entityType==='ticket'||Boolean(reminder.ticketId)
  return <Modal title="Follow-up Reminder" subtitle={isTicket?'A scheduled ticket action requires attention.':'A scheduled lead action requires attention.'} onClose={onClose} width="470px" className="followup-reminder-dialog">
    <div className="followup-reminder-card">
      <span className="followup-reminder-icon"><BellRing/></span>
      <div><span className="followup-reminder-type">{isTicket?'TICKET FOLLOW-UP':'LEAD FOLLOW-UP'}</span><h3>{reminder.title}</h3><p>{reminder.message}</p>{reminder.scheduledAt&&<small><CalendarClock/>Scheduled for {formatIndianDateTime(reminder.scheduledAt)}</small>}</div>
    </div>
    <footer className="modal-actions followup-reminder-actions"><button type="button" className="secondary-button" onClick={onClose}>Dismiss</button><button type="button" className="primary-button" onClick={onOpen}>{isTicket?'Open Tickets':'View Lead'}<ArrowRight/></button></footer>
  </Modal>
}
