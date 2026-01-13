import { BadRequestException, Injectable } from '@nestjs/common';
import * as PdfParse from 'pdf-parse-new'; // Use namespace import for compatibility

@Injectable()
export class PdfService {
  /**
   * Extract text from PDF file buffer
   */
  async extractTextFromPdf(fileBuffer: Buffer): Promise<string> {
    try {
      const parser = new PdfParse.SmartPDFParser();
      const data = await parser.parse(fileBuffer);
      return data.text;
    } catch (error) {
      console.error('PDF Parse Error:', error);
      throw new BadRequestException(
        'Failed to parse PDF file. Please ensure the file is a valid PDF.',
      );
    }
  }

  /**
   * Extract text from file buffer (treats all files as PDF for now)
   */
  async extractTextFromFile(fileBuffer: Buffer): Promise<string> {
    // Treat every file as PDF first as requested
    return this.extractTextFromPdf(fileBuffer);
  }
}
