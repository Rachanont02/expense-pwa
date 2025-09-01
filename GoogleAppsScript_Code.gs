// === Google Apps Script (Code.gs) ===
// File > New project, paste, then: Deploy > New deployment > Web app
// Who has access: Anyone with the link
// This will append rows to a Google Sheet named 'Expenses' (make it first).

const EXPECTED_TOKEN = 'YOUR_SECRET_TOKEN'; // optional

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    if (EXPECTED_TOKEN && EXPECTED_TOKEN !== (body.token || '')) {
      return ContentService.createTextOutput(JSON.stringify({ok:false, error:'bad token'})).setMimeType(ContentService.MimeType.JSON);
    }
    if (body.action !== 'append') {
      return ContentService.createTextOutput(JSON.stringify({ok:false, error:'unknown action'})).setMimeType(ContentService.MimeType.JSON);
    }
    const sh = SpreadsheetApp.getActive().getSheetByName('Expenses') || SpreadsheetApp.getActive().insertSheet('Expenses');
    // Ensure header
    if (sh.getLastRow() === 0) {
      sh.appendRow(['id','หมวดหมู่','คำอธิบาย','สกุล','จำนวนเงิน','หาร/คน','จำนวนคน','FX','จ่ายแล้ว','วันที่','timestamp']);
    }
    const d = body.data;
    const per = d.people ? (Number(d.amount)/Number(d.people)) : '';
    sh.appendRow([d.id, d.category, d.desc, d.currency, d.amount, per, d.people, d.fx, d.paid, d.date, new Date()]);
    return ContentService.createTextOutput(JSON.stringify({ok:true})).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ok:false, error: String(err)})).setMimeType(ContentService.MimeType.JSON);
  }
}
