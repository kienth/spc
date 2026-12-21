/**
 * SPC Business Income Tracker - Water Vendo Google Apps Script Backend
 *
 * Security:
 * - Set Script Property `API_PIN` in Apps Script -> Project Settings -> Script Properties
 *   to require a PIN for all GET and POST requests.
 * - Uses the container-bound spreadsheet automatically (or `SPREADSHEET_ID` Script Property).
 *
 * Deploy as Web App:
 * - Execute as: Me
 * - Who has access: Anyone
 */

var DEFAULT_TRANSACTIONS_SHEET = "export_12_20_26_1019";
var DEFAULT_BATCHES_SHEET = "Payout Batches";
var DEFAULT_GALLON_COST = 20;
var DEFAULT_SPC_RATE = 0.4;
var DEFAULT_PARTNER_RATE = 0.6;

function getConfig_() {
  var props = PropertiesService.getScriptProperties();
  return {
    spreadsheetId: props.getProperty("SPREADSHEET_ID") || "",
    apiPin: (props.getProperty("API_PIN") || "").trim(),
    transactionsSheetName:
      props.getProperty("TRANSACTIONS_SHEET_NAME") || DEFAULT_TRANSACTIONS_SHEET,
    gallonCost: Number(props.getProperty("GALLON_COST") || DEFAULT_GALLON_COST),
    spcShareRate: Number(props.getProperty("SPC_SHARE_RATE") || DEFAULT_SPC_RATE),
    partnerShareRate: Number(
      props.getProperty("PARTNER_SHARE_RATE") || DEFAULT_PARTNER_RATE
    ),
  };
}

function checkAuth_(providedPin) {
  var cfg = getConfig_();
  if (!cfg.apiPin) {
    return { authorized: true, pinRequired: false };
  }
  var ok = String(providedPin || "").trim() === cfg.apiPin;
  return { authorized: ok, pinRequired: true };
}

function getSpreadsheet_() {
  var cfg = getConfig_();
  if (cfg.spreadsheetId) {
    return SpreadsheetApp.openById(cfg.spreadsheetId);
  }
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) {
    throw new Error(
      "No active spreadsheet found. Set SPREADSHEET_ID in Script Properties."
    );
  }
  return active;
}

function getTransactionsSheet_() {
  var cfg = getConfig_();
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(cfg.transactionsSheetName);
  if (!sheet) {
    sheet = ss.getSheets()[0];
  }
  return sheet;
}

function getBatchesSheet_(createIfMissing) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(DEFAULT_BATCHES_SHEET);
  if (!sheet && createIfMissing) {
    sheet = ss.insertSheet(DEFAULT_BATCHES_SHEET);
    sheet
      .getRange(1, 1, 1, 10)
      .setValues([
        [
          "ID",
          "BATCH NAME",
          "START DATE",
          "END DATE",
          "SPC PAID",
          "SPC PAID AT",
          "ANTE CHE2X PAID",
          "ANTE CHE2X PAID AT",
          "NOTES",
          "CREATED AT",
        ],
      ]);
    sheet.getRange(1, 1, 1, 10).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function formatDateOnly_(value) {
  if (value instanceof Date) {
    return Utilities.formatDate(value, "Asia/Manila", "yyyy-MM-dd");
  }
  return String(value || "").trim();
}

function toBool_(value) {
  if (typeof value === "boolean") return value;
  return String(value || "").toLowerCase() === "true";
}

function readBatches_() {
  var sheet = getBatchesSheet_(false);
  if (!sheet) return [];
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  var values = sheet.getRange(2, 1, lastRow - 1, 10).getValues();
  var batches = [];
  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    var id = String(r[0] || "").trim();
    if (!id) continue;
    batches.push({
      rowIndex: i + 2,
      id: id,
      name: String(r[1] || "").trim(),
      startDate: formatDateOnly_(r[2]),
      endDate: formatDateOnly_(r[3]),
      spcPaid: toBool_(r[4]),
      spcPaidAt: formatTimeCell_(r[5]),
      partnerPaid: toBool_(r[6]),
      partnerPaidAt: formatTimeCell_(r[7]),
      notes: String(r[8] || "").trim(),
      createdAt: formatTimeCell_(r[9]),
    });
  }
  return batches;
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function formatTimeCell_(value) {
  if (value instanceof Date) {
    return Utilities.formatDate(value, "Asia/Manila", "MMM dd, yyyy");
  }
  var str = String(value || "").trim();
  if (!str) return "";
  var parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, "Asia/Manila", "MMM dd, yyyy");
  }
  return str;
}

function extractDateKey_(timeValue) {
  var dateObj = null;
  if (timeValue instanceof Date) {
    dateObj = timeValue;
  } else if (typeof timeValue === "string" && timeValue.trim() !== "") {
    var parsed = new Date(timeValue);
    if (!isNaN(parsed.getTime())) {
      dateObj = parsed;
    }
  }
  if (!dateObj) return "Unknown";
  return Utilities.formatDate(dateObj, "Asia/Manila", "yyyy-MM-dd");
}

function readWaterVendoPayload_() {
  var cfg = getConfig_();
  var ss = getSpreadsheet_();
  var sheet = getTransactionsSheet_();
  var lastRow = sheet.getLastRow();
  var transactions = [];

  if (lastRow >= 2) {
    var values = sheet.getRange(2, 1, lastRow - 1, 6).getValues();
    for (var i = 0; i < values.length; i++) {
      var row = values[i];
      var timeRaw = row[0];
      var type = String(row[1] || "").trim();
      var amount = Number(row[2] || 0);
      var category = String(row[3] || "").trim();
      var account = String(row[4] || "").trim();
      var notes = String(row[5] || "").trim();

      if (!timeRaw && !type && !amount && !category) {
        continue;
      }

      transactions.push({
        rowIndex: i + 2,
        time: formatTimeCell_(timeRaw),
        dateKey: extractDateKey_(timeRaw),
        type: type,
        amount: isNaN(amount) ? 0 : amount,
        category: category,
        account: account || "Cash",
        notes: notes,
      });
    }
  }

  var dailyMap = {};
  for (var j = 0; j < transactions.length; j++) {
    var tx = transactions[j];
    var key = tx.dateKey;
    if (!dailyMap[key]) {
      dailyMap[key] = {
        date: key,
        salesAmount: 0,
        gallonExpense: 0,
        otherExpense: 0,
        notesList: [],
      };
    }

    var isIncome = tx.type.toLowerCase().indexOf("income") !== -1;
    var isGallon = tx.category.toLowerCase().indexOf("gall") !== -1;

    if (isIncome) {
      dailyMap[key].salesAmount += tx.amount;
    } else if (isGallon) {
      dailyMap[key].gallonExpense += tx.amount;
    } else {
      dailyMap[key].otherExpense += tx.amount;
    }

    if (tx.notes) {
      dailyMap[key].notesList.push(tx.notes);
    }
  }

  var sortedDates = Object.keys(dailyMap).sort();
  var dailySummary = [];
  var totals = {
    totalSales: 0,
    gallonExpense: 0,
    otherExpense: 0,
    gallonsSold: 0,
    netProfit: 0,
    spcShare: 0,
    partnerShare: 0,
  };

  for (var k = 0; k < sortedDates.length; k++) {
    var d = dailyMap[sortedDates[k]];
    var totalExp = d.gallonExpense + d.otherExpense;
    var gallonCount = cfg.gallonCost > 0 ? d.gallonExpense / cfg.gallonCost : 0;
    var netAmount = d.salesAmount - totalExp;
    var spcShare = Number((netAmount * cfg.spcShareRate).toFixed(2));
    var partnerShare = Number((netAmount * cfg.partnerShareRate).toFixed(2));

    dailySummary.push({
      date: d.date,
      salesAmount: Number(d.salesAmount.toFixed(2)),
      gallonExpense: Number(d.gallonExpense.toFixed(2)),
      otherExpense: Number(d.otherExpense.toFixed(2)),
      gallonCount: Number(gallonCount.toFixed(2)),
      netAmount: Number(netAmount.toFixed(2)),
      spcShare: spcShare,
      partnerShare: partnerShare,
      notes: d.notesList.join("; "),
    });

    totals.totalSales += d.salesAmount;
    totals.gallonExpense += d.gallonExpense;
    totals.otherExpense += d.otherExpense;
    totals.gallonsSold += gallonCount;
    totals.netProfit += netAmount;
    totals.spcShare += spcShare;
    totals.partnerShare += partnerShare;
  }

  totals.totalSales = Number(totals.totalSales.toFixed(2));
  totals.gallonExpense = Number(totals.gallonExpense.toFixed(2));
  totals.otherExpense = Number(totals.otherExpense.toFixed(2));
  totals.gallonsSold = Number(totals.gallonsSold.toFixed(2));
  totals.netProfit = Number(totals.netProfit.toFixed(2));
  totals.spcShare = Number(totals.spcShare.toFixed(2));
  totals.partnerShare = Number(totals.partnerShare.toFixed(2));

  return {
    ok: true,
    business: "water-vendo",
    spreadsheetId: ss.getId(),
    sheetName: sheet.getName(),
    updatedAt: new Date().toISOString(),
    config: {
      gallonCost: cfg.gallonCost,
      spcShareRate: cfg.spcShareRate,
      partnerShareRate: cfg.partnerShareRate,
      partnerName: "Ante Che2x",
    },
    totals: totals,
    dailySummary: dailySummary,
    transactions: transactions,
    batches: readBatches_(),
  };
}

function doGet(e) {
  try {
    var providedPin = (e && e.parameter && e.parameter.pin) || "";
    var auth = checkAuth_(providedPin);
    if (!auth.authorized) {
      return jsonResponse_({
        ok: false,
        unauthorized: true,
        pinRequired: true,
        error: "Invalid or missing PIN",
      });
    }

    var action = (e && e.parameter && e.parameter.action) || "getWaterVendo";

    if (action === "health") {
      var ss = getSpreadsheet_();
      return jsonResponse_({
        ok: true,
        status: "healthy",
        pinRequired: auth.pinRequired,
        spreadsheetName: ss.getName(),
        sheets: ss.getSheets().map(function (s) {
          return s.getName();
        }),
        timestamp: new Date().toISOString(),
      });
    }

    return jsonResponse_(readWaterVendoPayload_());
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    var body = JSON.parse(raw);

    var auth = checkAuth_(body.pin);
    if (!auth.authorized) {
      return jsonResponse_({
        ok: false,
        unauthorized: true,
        pinRequired: true,
        error: "Invalid or missing PIN",
      });
    }

    var action = body.action || "";
    var sheet = getTransactionsSheet_();

    if (action === "addTransaction") {
      var tx = body.transaction || body;
      var timeStr = tx.time || formatTimeCell_(new Date());
      var typeStr = tx.type || "(+) Income";
      var amountNum = Number(tx.amount);
      if (isNaN(amountNum) || amountNum < 0) {
        return jsonResponse_({ ok: false, error: "Invalid amount" });
      }
      var categoryStr =
        tx.category || (typeStr.indexOf("Income") !== -1 ? "Sale" : "Galloon");
      var accountStr = tx.account || "Cash";
      var notesStr = tx.notes || "";

      sheet.appendRow([timeStr, typeStr, amountNum, categoryStr, accountStr, notesStr]);
      return jsonResponse_(readWaterVendoPayload_());
    }

    if (action === "addTransactionsBulk") {
      var list = body.transactions;
      if (!Array.isArray(list) || list.length === 0) {
        return jsonResponse_({ ok: false, error: "transactions array is required" });
      }
      var rowsToInsert = [];
      for (var ti = 0; ti < list.length; ti++) {
        var item = list[ti] || {};
        var amt = Number(item.amount);
        if (isNaN(amt) || amt <= 0) {
          continue;
        }
        var tType = item.type || "(+) Income";
        rowsToInsert.push([
          item.time || formatTimeCell_(new Date()),
          tType,
          amt,
          item.category || (tType.indexOf("Income") !== -1 ? "Sale" : "Galloon"),
          item.account || "Cash",
          item.notes || "",
        ]);
      }
      if (rowsToInsert.length === 0) {
        return jsonResponse_({ ok: false, error: "No valid transactions to add" });
      }
      var startRow = sheet.getLastRow() + 1;
      sheet.getRange(startRow, 1, rowsToInsert.length, 6).setValues(rowsToInsert);
      return jsonResponse_(readWaterVendoPayload_());
    }

    if (action === "updateTransaction") {
      var rowIndex = Number(body.rowIndex);
      var updated = body.transaction || body;
      if (!rowIndex || rowIndex < 2 || rowIndex > sheet.getLastRow()) {
        return jsonResponse_({ ok: false, error: "Invalid rowIndex" });
      }
      var updatedAmount = Number(updated.amount);
      if (isNaN(updatedAmount) || updatedAmount < 0) {
        return jsonResponse_({ ok: false, error: "Invalid amount" });
      }

      sheet
        .getRange(rowIndex, 1, 1, 6)
        .setValues([
          [
            updated.time || formatTimeCell_(new Date()),
            updated.type || "(+) Income",
            updatedAmount,
            updated.category || "Sale",
            updated.account || "Cash",
            updated.notes || "",
          ],
        ]);
      return jsonResponse_(readWaterVendoPayload_());
    }

    if (action === "deleteTransaction") {
      var delIndex = Number(body.rowIndex);
      if (!delIndex || delIndex < 2 || delIndex > sheet.getLastRow()) {
        return jsonResponse_({ ok: false, error: "Invalid rowIndex" });
      }
      sheet.deleteRow(delIndex);
      return jsonResponse_(readWaterVendoPayload_());
    }

    if (action === "addBatch") {
      var b = body.batch || body;
      if (!b.startDate || !b.endDate) {
        return jsonResponse_({
          ok: false,
          error: "startDate and endDate are required",
        });
      }
      var batchSheet = getBatchesSheet_(true);
      var newId = "batch-" + new Date().getTime();
      var nowLabel = formatTimeCell_(new Date());
      batchSheet.appendRow([
        newId,
        b.name || b.startDate + " to " + b.endDate,
        b.startDate,
        b.endDate,
        false,
        "",
        false,
        "",
        b.notes || "",
        nowLabel,
      ]);
      return jsonResponse_(readWaterVendoPayload_());
    }

    if (action === "updateBatchPayment") {
      var targetId = String(body.id || "").trim();
      var batchSheetUpd = getBatchesSheet_(true);
      var lastBatchRow = batchSheetUpd.getLastRow();
      if (lastBatchRow < 2) {
        return jsonResponse_({ ok: false, error: "Batch not found" });
      }
      var rows = batchSheetUpd.getRange(2, 1, lastBatchRow - 1, 10).getValues();
      var foundRow = -1;
      for (var bi = 0; bi < rows.length; bi++) {
        if (String(rows[bi][0] || "").trim() === targetId) {
          foundRow = bi + 2;
          break;
        }
      }
      if (foundRow === -1) {
        return jsonResponse_({ ok: false, error: "Batch not found: " + targetId });
      }

      var paidTimestamp = formatTimeCell_(new Date());
      var currentSpcPaid = toBool_(rows[foundRow - 2][4]);
      var currentSpcAt = rows[foundRow - 2][5];
      var currentPartnerPaid = toBool_(rows[foundRow - 2][6]);
      var currentPartnerAt = rows[foundRow - 2][7];

      if (body.markAllPaid === true) {
        currentSpcPaid = true;
        currentSpcAt = currentSpcAt || paidTimestamp;
        currentPartnerPaid = true;
        currentPartnerAt = currentPartnerAt || paidTimestamp;
      } else {
        if (typeof body.spcPaid === "boolean") {
          currentSpcPaid = body.spcPaid;
          currentSpcAt = body.spcPaid ? paidTimestamp : "";
        }
        if (typeof body.partnerPaid === "boolean") {
          currentPartnerPaid = body.partnerPaid;
          currentPartnerAt = body.partnerPaid ? paidTimestamp : "";
        }
      }

      batchSheetUpd
        .getRange(foundRow, 5, 1, 4)
        .setValues([
          [currentSpcPaid, currentSpcAt, currentPartnerPaid, currentPartnerAt],
        ]);
      return jsonResponse_(readWaterVendoPayload_());
    }

    if (action === "deleteBatch") {
      var delId = String(body.id || "").trim();
      var batchSheetDel = getBatchesSheet_(false);
      if (!batchSheetDel || batchSheetDel.getLastRow() < 2) {
        return jsonResponse_({ ok: false, error: "Batch not found" });
      }
      var delRows = batchSheetDel
        .getRange(2, 1, batchSheetDel.getLastRow() - 1, 1)
        .getValues();
      for (var di = 0; di < delRows.length; di++) {
        if (String(delRows[di][0] || "").trim() === delId) {
          batchSheetDel.deleteRow(di + 2);
          return jsonResponse_(readWaterVendoPayload_());
        }
      }
      return jsonResponse_({ ok: false, error: "Batch not found: " + delId });
    }

    return jsonResponse_({ ok: false, error: "Unknown action: " + action });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}
