import React from "react";
import {
  Html,
  Head,
  Preview,
  Body,
  Container,
  Text,
  Heading,
  Hr,
  Section,
} from "@react-email/components";
import { render } from "@react-email/render";
export type ReceiptData = {
  id: string;
  name: string;
  amount: string;
  reference: string;
};
export async function receiptHtml(r: ReceiptData) {
  return render(
    <Html lang="en">
      <Head>
        <meta name="color-scheme" content="light dark" />
        <meta name="supported-color-schemes" content="light dark" />
        <style>{`@media(prefers-color-scheme:dark){body,.paper{background:#132925!important;color:#f4f1e9!important}.muted{color:#b6c9c1!important}}`}</style>
      </Head>
      <Preview>Your receipt is ready. RWF {r.amount} recorded.</Preview>
      <Body
        style={{
          backgroundColor: "#f2f0e8",
          color: "#183b32",
          fontFamily: "Arial,sans-serif",
        }}
      >
        <Container
          className="paper"
          style={{
            backgroundColor: "#fff",
            padding: "40px",
            maxWidth: "560px",
          }}
        >
          <Text>QUEUEMAILER / RECEIPT</Text>
          <Heading>One less thing to worry about.</Heading>
          <Text>Hello {r.name},</Text>
          <Text>
            Your demonstration transaction has been recorded. This is your
