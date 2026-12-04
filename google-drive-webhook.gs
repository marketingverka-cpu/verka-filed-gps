/**
 * ============================================================================
 * VERKA FIELD AUDIT - GOOGLE DRIVE PHOTO WEBHOOK
 * ============================================================================
 * This Google Apps Script automatically receives stamped photos from the
 * Verka GPS Tracker web app, saves them into a Google Drive folder named
 * "Verka Field Photos", and returns the direct Google Drive URL.
 *
 * HOW TO DEPLOY (Takes 1 Minute):
 * 1. Open Google Drive (or your Google Sheet linked to the Google Form).
 * 2. Click "Extensions" > "Apps Script" (or go to script.google.com and click "New project").
 * 3. Delete any default code in Code.gs, paste this entire file, and click Save (Ctrl+S).
 * 4. Click the blue "Deploy" button (top-right) > "New deployment".
 * 5. Select type: "Web app" (click the gear icon ⚙️ if not visible).
 * 6. Set Description: "Verka Field Photos Webhook".
 * 7. Set "Execute as": "Me (your-email@gmail.com)".
 * 8. Set "Who has access": "Anyone"  <-- CRITICAL (allows field staff to upload).
 * 9. Click "Deploy" > "Authorize access" (choose your Google account, click Advanced > Go to Untitled project).
 * 10. Copy the "Web app URL" (looks like: https://script.google.com/macros/s/.../exec).
 * 11. Paste that URL into the Verka GPS Tracker App -> ⚙️ Settings -> "Google Drive Webhook URL".
 * ============================================================================
 */

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return ContentService.createTextOutput(JSON.stringify({
        status: "error",
        message: "No POST payload received"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    var data = JSON.parse(e.postData.contents);
    var rawBase64 = data.base64Photo || data.photoBase64 || data.image || "";
    
    // Extract base64 image data
    var base64Data = rawBase64.replace(/^data:image\/\w+;base64,/, "");
    if (!base64Data) {
      return ContentService.createTextOutput(JSON.stringify({
        status: "error",
        message: "Invalid image base64 data"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    var decodedBytes = Utilities.base64Decode(base64Data);
    var staffCode = (data.staffId || "Staff").replace(/[^a-zA-Z0-9_-]/g, "_");
    var centerCode = (data.centerCode || "Center").replace(/[^a-zA-Z0-9_-]/g, "_");
    var dateStamp = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyyMMdd_HHmmss");
    var fileName = data.fileName || data.filename || ("Verka_" + staffCode + "_" + centerCode + "_" + dateStamp + ".jpg");
    var mimeType = data.mimeType || "image/jpeg";

    var blob = Utilities.newBlob(decodedBytes, mimeType, fileName);

    // Save directly into the user's specified Google Drive folder:
    // https://drive.google.com/drive/folders/1cLqyQTtGvfZ0pGPG5GXTKtwWXFtbtaSU
    var TARGET_FOLDER_ID = "1cLqyQTtGvfZ0pGPG5GXTKtwWXFtbtaSU";
    var folder;
    try {
      folder = DriveApp.getFolderById(TARGET_FOLDER_ID);
    } catch (fErr) {
      // Fallback: find or create "Verka Field Photos" if ID is not accessible
      var folders = DriveApp.getFoldersByName("Verka Field Photos");
      folder = folders.hasNext() ? folders.next() : DriveApp.createFolder("Verka Field Photos");
    }

    // Save stamped photo to Google Drive folder
    var file = folder.createFile(blob);

    // Set file sharing: Anyone with link can view (ignore Workspace restriction errors)
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (shareErr) {
      // Some Google Workspace domains restrict public link sharing; file is still saved in Drive
    }

    // Get public Google Drive URL
    var fileUrl = file.getUrl();
    var fileId = file.getId();

    // If script is attached to a Google Sheet, optionally append record to active sheet:
    try {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      if (ss) {
        var sheet = ss.getActiveSheet();
        var accVal = data.gpsAccuracy || (data.accuracy ? (data.accuracy + " m") : (data.acc ? (data.acc + " m") : ""));
        sheet.appendRow([
          new Date(),
          data.staffId || "",
          data.centerCode || "",
          data.lat || data.latitude || "",
          data.lon || data.longitude || "",
          accVal,
          data.address || "",
          fileUrl
        ]);
      }
    } catch (sheetErr) {
      // Standalone script mode - ignore sheet errors
    }

    // Return success JSON
    return ContentService.createTextOutput(JSON.stringify({
      status: "success",
      photoUrl: fileUrl,
      fileUrl: fileUrl,
      fileId: fileId,
      fileName: fileName,
      folderId: TARGET_FOLDER_ID
    })).setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      status: "error",
      message: err.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  // Test endpoint to verify deployment is live
  return ContentService.createTextOutput(JSON.stringify({
    status: "online",
    service: "Verka Field Photos Drive Webhook",
    folderId: "1cLqyQTtGvfZ0pGPG5GXTKtwWXFtbtaSU",
    timestamp: new Date().toISOString()
  })).setMimeType(ContentService.MimeType.JSON);
}
