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
