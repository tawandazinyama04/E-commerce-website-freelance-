const supabaseUrl = "https://jbpklusuksmpnvjgocgn.supabase.co";
const supabaseAnonKey = "sb_publishable_uwB2TOIVQev_DFXm_ngzyA_y6ajAEMo";

// Create the client using the CDN global loaded via <script> tag
const _supabase = supabase.createClient(supabaseUrl, supabaseAnonKey);

// Set on window so non-module scripts can access it
window.supabase = _supabase;

// Named export so ES module imports work:
//   import { supabase } from './supabaseClient.js'
export { _supabase as supabase };

console.log("Supabase loaded:", window.supabase);