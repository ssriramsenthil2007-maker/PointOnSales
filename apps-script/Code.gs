/**
 * PointOnSales — Google Apps Script Backend for Google Sheets
 *
 * Setup:
 * 1. Open a Google Sheet (or create a new one at sheets.new).
 * 2. Click Extensions -> Apps Script.
 * 3. Replace the default code with this entire file and click Save.
 * 4. Click Deploy -> New deployment -> Select type: Web app.
 * 5. Set "Execute as": Me, and "Who has access": Anyone.
 * 6. Click Deploy, authorize access, and copy the Web app URL (ending in /exec).
 */

var SHEETS_CONFIG = {
  Records: [
    'id',
    'recordType',
    'referenceNo',
    'vehicleType',
    'brand',
    'model',
    'year',
    'customerName',
    'customerPhone',
    'buyerName',
    'buyerFatherName',
    'buyerAddress',
    'buyerPhone',
    'buyerLandmark',
    'sellerName',
    'sellerFatherName',
    'sellerAddress',
    'sellerPhone',
    'sellerLandmark',
    'vehiclePrice',
    'soldPrice',
    'netProfit',
    'city',
    'saleDate',
    'amount',
    'notes',
    'photosJson',
    'ownerId',
    'createdAt',
    'updatedAt',
  ],
  Listings: [
    'id',
    'code',
    'type',
    'subType',
    'brand',
    'model',
    'year',
    'kmDriven',
    'fuelType',
    'transmission',
    'ownership',
    'rtoLocation',
    'city',
    'locality',
    'price',
    'description',
    'photosJson',
    'verified',
    'status',
    'ownerId',
    'sellerName',
    'sellerInitials',
    'sellerPhone',
    'views',
    'inquiriesCount',
    'createdAt',
    'updatedAt',
    'soldAt',
  ],
  Inquiries: [
    'id',
    'listingId',
    'buyerName',
    'buyerPhone',
    'message',
    'createdAt',
  ],
  Users: [
    'id',
    'fullName',
    'mobile',
    'email',
    'city',
    'initials',
    'passwordHash',
    'passwordSalt',
    'createdAt',
  ],
};

function getOrCreateSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function readSheetObjects_(ss, name, headers) {
  var sheet = getOrCreateSheet_(ss, name, headers);
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  var lastCol = Math.max(sheet.getLastColumn(), headers.length);
  var sheetHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) {
    return String(h || '').trim();
  });
  var values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();

  return values.map(function (row) {
    var obj = {};
    for (var i = 0; i < sheetHeaders.length; i++) {
      var key = sheetHeaders[i];
      if (!key) continue;
      var val = row[i];
      if (key === 'photosJson') {
        try {
          obj.photos = val ? JSON.parse(String(val)) : [];
        } catch (err) {
          obj.photos = [];
        }
      } else if (
        key === 'year' ||
        key === 'amount' ||
        key === 'vehiclePrice' ||
        key === 'soldPrice' ||
        key === 'netProfit' ||
        key === 'kmDriven' ||
        key === 'price' ||
        key === 'views' ||
        key === 'inquiriesCount'
      ) {
        obj[key] = val === '' || val === null || val === undefined ? undefined : Number(val) || 0;
      } else if (key === 'verified') {
        obj[key] = val === true || String(val).toLowerCase() === 'true';
      } else if (val instanceof Date) {
        obj[key] = key === 'saleDate' ? Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd') : val.toISOString();
      } else {
        obj[key] = val === '' ? '' : String(val);
      }
    }
    if (!obj.soldAt) delete obj.soldAt;
    if (!obj.email) delete obj.email;
    return obj;
  });
}

function writeSheetObjects_(ss, name, headers, items) {
  var sheet = getOrCreateSheet_(ss, name, headers);
  sheet.clearContents();
  var rows = [headers];

  for (var i = 0; i < items.length; i++) {
    var item = items[i] || {};
    var row = [];
    for (var j = 0; j < headers.length; j++) {
      var key = headers[j];
      if (key === 'photosJson') {
        row.push(JSON.stringify(item.photos || []));
      } else if (item[key] !== undefined && item[key] !== null) {
        row.push(item[key]);
      } else {
        row.push('');
      }
    }
    rows.push(row);
  }

  sheet.getRange(1, 1, rows.length, headers.length).setValues(rows);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  sheet.setFrozenRows(1);
}

function checkToken_(providedToken) {
  var expected = PropertiesService.getScriptProperties().getProperty('APPS_SCRIPT_TOKEN');
  if (!expected) return true;
  return String(providedToken || '') === String(expected);
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    if (!checkToken_(params.token)) {
      return jsonResponse_({ ok: false, error: 'Unauthorized' });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    return jsonResponse_({
      ok: true,
      records: readSheetObjects_(ss, 'Records', SHEETS_CONFIG.Records),
      listings: readSheetObjects_(ss, 'Listings', SHEETS_CONFIG.Listings),
      inquiries: readSheetObjects_(ss, 'Inquiries', SHEETS_CONFIG.Inquiries),
      users: readSheetObjects_(ss, 'Users', SHEETS_CONFIG.Users),
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!checkToken_(body.token)) {
      return jsonResponse_({ ok: false, error: 'Unauthorized' });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var payload = body.payload || {};

    if (Array.isArray(payload.records)) {
      writeSheetObjects_(ss, 'Records', SHEETS_CONFIG.Records, payload.records);
    }
    if (Array.isArray(payload.listings)) {
      writeSheetObjects_(ss, 'Listings', SHEETS_CONFIG.Listings, payload.listings);
    }
    if (Array.isArray(payload.inquiries)) {
      writeSheetObjects_(ss, 'Inquiries', SHEETS_CONFIG.Inquiries, payload.inquiries);
    }
    if (Array.isArray(payload.users)) {
      writeSheetObjects_(ss, 'Users', SHEETS_CONFIG.Users, payload.users);
    }

    return jsonResponse_({ ok: true, syncedAt: new Date().toISOString() });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
